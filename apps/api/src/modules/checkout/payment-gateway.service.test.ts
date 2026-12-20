import { describe, expect, it } from 'vitest';
import { paymentGatewayEnvSchema } from '@nivara/validation';
import { PaymentGatewayService, type GatewayOrder } from './payment-gateway.service.js';

const order: GatewayOrder = {
  orderNumber: 'NVR0123456789ABC',
  totalPoisha: '208000',
  customerEmail: 'customer@example.com',
  items: [
    {
      productId: '65a1b2c3d4e5f67890123456',
      productSlug: 'cotton-kurti',
      productName: 'Cotton kurti',
      categoryName: 'Kurtis',
      variantId: '65a1b2c3d4e5f67890123457',
      variantName: 'Medium',
      size: 'M',
      color: null,
      quantity: 1,
      unitPricePoisha: '200000',
      imageUrl: null,
      imageAlt: 'Cotton kurti',
    },
  ],
  shippingAddress: {
    recipientName: 'Nivara Customer',
    phone: '+8801712345678',
    division: 'Dhaka',
    district: 'Dhaka',
    upazilaThana: 'Dhanmondi',
    area: 'Dhanmondi',
    addressLine: 'House 1, Road 1',
    postalCode: null,
  },
};

describe('payment gateway security', () => {
  it('keeps online methods unavailable without credentials and HTTPS callbacks', () => {
    const service = new PaymentGatewayService(
      paymentGatewayEnvSchema.parse({}),
    );

    expect(
      service.getPaymentMethods().filter((method) => method.available),
    ).toEqual([
      {
        id: 'CASH_ON_DELIVERY',
        label: 'Cash on delivery',
        available: true,
      },
    ]);
  });

  it('rejects a payment redirect outside the SSLCOMMERZ host', async () => {
    const env = paymentGatewayEnvSchema.parse({
      API_PUBLIC_URL: 'https://api.example.com/api/v1',
      SSLCOMMERZ_STORE_ID: 'sandbox-store',
      SSLCOMMERZ_STORE_PASSWORD: 'sandbox-password',
    });
    const fetcher: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          GatewayPageURL: 'https://attacker.example/fake-payment',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    const service = new PaymentGatewayService(env, fetcher);

    await expect(service.initiate('SSLCOMMERZ', order)).rejects.toThrow(
      'SSLCOMMERZ returned an unexpected payment URL',
    );
  });
});
