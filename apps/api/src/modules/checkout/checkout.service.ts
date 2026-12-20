import { randomUUID } from 'node:crypto';
import {
  DeliveryArea,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  ProductStatus,
  type Order,
} from '@nivara/database';
import {
  checkoutOrderResponseSchema,
  checkoutShippingAddressSchema,
  customerOrderSchema,
  type CheckoutOrderInput,
  type CheckoutOrderItem,
  type CheckoutShippingAddress,
  type CustomerOrder,
  type PaymentGatewayEnvironment,
} from '@nivara/validation';
import { HttpError } from '../../lib/http-error.js';
import { DeliverySettingsService } from './delivery-settings.service.js';
import {
  PaymentGatewayService,
  type GatewayOrder,
} from './payment-gateway.service.js';

function toCustomerOrder(order: Order): CustomerOrder {
  return customerOrderSchema.parse({
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalPoisha: order.subtotalPoisha.toString(),
    deliveryFeePoisha: order.deliveryFeePoisha.toString(),
    totalPoisha: order.totalPoisha.toString(),
    deliveryArea: order.deliveryArea,
    items: order.items,
    shippingAddress: order.shippingAddress,
    createdAt: order.createdAt.toISOString(),
  });
}

function asGatewayOrder(order: Order): GatewayOrder {
  const items = checkoutOrderResponseSchema.shape.order.shape.items.parse(
    order.items,
  );
  const shippingAddress = checkoutShippingAddressSchema.parse(
    order.shippingAddress,
  );
  return {
    orderNumber: order.orderNumber,
    totalPoisha: order.totalPoisha.toString(),
    items,
    shippingAddress,
    customerEmail: order.customerEmail,
  };
}

function toPaymentMethod(method: CheckoutOrderInput['paymentMethod']) {
  switch (method) {
    case 'CASH_ON_DELIVERY':
      return PaymentMethod.CASH_ON_DELIVERY;
    case 'SSLCOMMERZ':
      return PaymentMethod.SSLCOMMERZ;
    case 'BKASH':
      return PaymentMethod.BKASH;
  }
}

export class CheckoutService {
  private readonly deliverySettings: DeliverySettingsService;
  private readonly gateways: PaymentGatewayService;

  constructor(
    private readonly prisma: PrismaClient,
    gatewayEnvironment?: PaymentGatewayEnvironment,
    fetcher?: typeof fetch,
  ) {
    this.deliverySettings = new DeliverySettingsService(prisma);
    this.gateways = new PaymentGatewayService(gatewayEnvironment, fetcher);
  }

  get webAppUrl(): string {
    return this.gateways.webAppUrl;
  }

  async getConfiguration() {
    const deliveryFees = await this.deliverySettings.get();
    return {
      deliveryFees,
      paymentMethods: this.gateways.getPaymentMethods(),
    };
  }

  async getDeliverySettings() {
    return this.deliverySettings.get();
  }

  async updateDeliverySettings(
    insideDhakaDeliveryFeePoisha: string,
    outsideDhakaDeliveryFeePoisha: string,
  ) {
    return this.deliverySettings.update({
      insideDhakaDeliveryFeePoisha,
      outsideDhakaDeliveryFeePoisha,
    });
  }

  async createOrder(userId: string, input: CheckoutOrderInput) {
    if (
      input.paymentMethod !== 'CASH_ON_DELIVERY' &&
      !this.gateways
        .getPaymentMethods()
        .some(
          (method) => method.id === input.paymentMethod && method.available,
        )
    ) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'The selected online payment method is not configured.',
      );
    }

    const [address, settings] = await Promise.all([
      this.prisma.address.findFirst({
        where: { id: input.addressId, userId },
      }),
      this.deliverySettings.get(),
    ]);
    if (!address) {
      throw new HttpError(404, 'ADDRESS_NOT_FOUND', 'Delivery address not found');
    }

    const requestedVariants = await this.prisma.productVariant.findMany({
      where: {
        id: { in: input.items.map((item) => item.variantId) },
        isActive: true,
        product: {
          status: ProductStatus.PUBLISHED,
          category: { isActive: true },
        },
      },
      include: {
        product: {
          include: {
            category: { select: { name: true } },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
            },
          },
        },
      },
    });
    const variantById = new Map(
      requestedVariants.map((variant) => [variant.id, variant]),
    );
    if (requestedVariants.length !== input.items.length) {
      throw new HttpError(
        409,
        'CART_ITEM_UNAVAILABLE',
        'One or more selected options are no longer available.',
      );
    }

    const orderItems: CheckoutOrderItem[] = input.items.map((requested) => {
      const variant = variantById.get(requested.variantId);
      if (!variant || variant.productId !== requested.productId) {
        throw new HttpError(
          409,
          'CART_ITEM_UNAVAILABLE',
          'One or more selected options are no longer available.',
        );
      }
      if (variant.pricePoisha.toString() !== requested.expectedPricePoisha) {
        throw new HttpError(
          409,
          'PRICE_CHANGED',
          `${variant.product.name} changed price. Refresh your cart before placing the order.`,
        );
      }

      return {
        productId: variant.productId,
        productSlug: variant.product.slug,
        productName: variant.product.name,
        categoryName: variant.product.category.name,
        variantId: variant.id,
        variantName: variant.name,
        size: variant.size,
        color: variant.color,
        quantity: requested.quantity,
        unitPricePoisha: variant.pricePoisha.toString(),
        imageUrl: variant.product.images[0]?.imageUrl ?? null,
        imageAlt: variant.product.images[0]?.altText ?? variant.product.name,
      };
    });

    const subtotalPoisha = orderItems.reduce(
      (total, item) =>
        total + BigInt(item.unitPricePoisha) * BigInt(item.quantity),
      0n,
    );
    const insideDhaka = address.district.trim().toLowerCase() === 'dhaka';
    const deliveryArea = insideDhaka
      ? DeliveryArea.INSIDE_DHAKA
      : DeliveryArea.OUTSIDE_DHAKA;
    const deliveryFeePoisha = BigInt(
      insideDhaka
        ? settings.insideDhakaDeliveryFeePoisha
        : settings.outsideDhakaDeliveryFeePoisha,
    );
    const totalPoisha = subtotalPoisha + deliveryFeePoisha;
    const orderNumber = `NVR${randomUUID().replaceAll('-', '').slice(0, 15).toUpperCase()}`;
    const shippingAddress: CheckoutShippingAddress = {
      recipientName: address.recipientName,
      phone: address.phoneNormalized,
      division: address.division,
      district: address.district,
      upazilaThana: address.upazilaThana,
      area: address.area,
      addressLine: address.addressLine,
      postalCode: address.postalCode,
    };
    const method = toPaymentMethod(input.paymentMethod);
    const order = await this.prisma.order.create({
      data: {
        userId,
        addressId: address.id,
        orderNumber,
        status:
          method === PaymentMethod.CASH_ON_DELIVERY
            ? OrderStatus.CONFIRMED
            : OrderStatus.AWAITING_PAYMENT,
        paymentMethod: method,
        paymentStatus: PaymentStatus.PENDING,
        subtotalPoisha,
        deliveryFeePoisha,
        totalPoisha,
        deliveryArea,
        items: orderItems,
        shippingAddress,
        customerEmail: input.customerEmail,
      },
    });

    if (input.paymentMethod !== 'CASH_ON_DELIVERY') {
      try {
        const gatewayOrder: GatewayOrder = {
          ...asGatewayOrder(order),
        };
        const session = await this.gateways.initiate(input.paymentMethod, gatewayOrder);
        const updatedOrder = await this.prisma.order.update({
          where: { id: order.id },
          data: { gatewayReference: session.gatewayReference },
        });
        return checkoutOrderResponseSchema.parse({
          order: toCustomerOrder(updatedOrder),
          redirectUrl: session.redirectUrl,
        });
      } catch (error) {
        await this.prisma.order.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.CANCELLED,
            paymentStatus: PaymentStatus.FAILED,
          },
        });
        throw error;
      }
    }

    return checkoutOrderResponseSchema.parse({
      order: toCustomerOrder(order),
      redirectUrl: null,
    });
  }

  async getCustomerOrder(userId: string, orderNumber: string) {
    const order = await this.prisma.order.findFirst({
      where: { userId, orderNumber },
    });
    if (!order) {
      throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    return toCustomerOrder(order);
  }

  async handleSslCommerzCallback(data: Record<string, string>) {
    const orderNumber = data.tran_id;
    const order = orderNumber
      ? await this.prisma.order.findFirst({
          where: {
            orderNumber,
            paymentMethod: PaymentMethod.SSLCOMMERZ,
          },
        })
      : null;
    if (!order) {
      throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    if (order.paymentStatus === PaymentStatus.PAID) return order.orderNumber;

    const payment = await this.gateways.verifySslCommerzCallback(
      data,
      asGatewayOrder(order),
    );
    if (payment) {
      await this.markPaid(order, payment.transactionId);
    }
    return order.orderNumber;
  }

  async handleBkashCallback(paymentId: string, status: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        gatewayReference: paymentId,
        paymentMethod: PaymentMethod.BKASH,
      },
    });
    if (!order) {
      throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    if (order.paymentStatus !== PaymentStatus.PAID && status === 'success') {
      const payment = await this.gateways.verifyBkashCallback(
        paymentId,
        asGatewayOrder(order),
      );
      if (payment) {
        await this.markPaid(order, payment.transactionId);
      }
    }
    return order.orderNumber;
  }

  private async markPaid(order: Order, transactionId: string) {
    await this.prisma.order.updateMany({
      where: {
        id: order.id,
        paymentStatus: PaymentStatus.PENDING,
      },
      data: {
        status: OrderStatus.CONFIRMED,
        paymentStatus: PaymentStatus.PAID,
        gatewayTransactionId: transactionId,
      },
    });
  }
}
