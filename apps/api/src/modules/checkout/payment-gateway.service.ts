import { createHash, timingSafeEqual } from 'node:crypto';
import {
  parseEnv,
  paymentGatewayEnvSchema,
  type CheckoutOrderItem,
  type CheckoutShippingAddress,
  type PaymentGatewayEnvironment,
} from '@nivara/validation';
import { HttpError } from '../../lib/http-error.js';

export interface GatewayOrder {
  orderNumber: string;
  totalPoisha: string;
  items: CheckoutOrderItem[];
  shippingAddress: CheckoutShippingAddress;
  customerEmail: string | null;
}

export interface GatewaySession {
  redirectUrl: string;
  gatewayReference: string;
}

export interface VerifiedPayment {
  transactionId: string;
}

interface CachedBkashToken {
  value: string;
  expiresAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function poishaToTaka(value: string): string {
  const amount = BigInt(value);
  return `${amount / 100n}.${(amount % 100n).toString().padStart(2, '0')}`;
}

function takaToPoisha(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const taka = BigInt(match[1] ?? '0');
  const poisha = BigInt((match[2] ?? '').padEnd(2, '0'));
  return (taka * 100n + poisha).toString();
}

function hasExpectedPaymentDetails(
  payload: Record<string, unknown>,
  order: GatewayOrder,
  invoiceField: 'merchantInvoiceNumber' | 'merchantInvoice',
): string | null {
  const invoice = getString(payload[invoiceField]);
  const amount = takaToPoisha(payload.amount);
  const transactionId = getString(payload.trxId);
  if (
    payload.transactionStatus !== 'Completed' ||
    payload.currency !== 'BDT' ||
    payload.intent !== 'sale' ||
    invoice !== order.orderNumber ||
    amount !== order.totalPoisha ||
    !transactionId
  ) {
    return null;
  }
  return transactionId;
}

export class PaymentGatewayService {
  private cachedBkashToken: CachedBkashToken | null = null;
  private bkashTokenRequest: Promise<string> | null = null;

  constructor(
    private readonly env: PaymentGatewayEnvironment = parseEnv(
      paymentGatewayEnvSchema,
    ),
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  get webAppUrl(): string {
    return this.env.WEB_APP_URL;
  }

  getPaymentMethods() {
    return [
      {
        id: 'CASH_ON_DELIVERY' as const,
        label: 'Cash on delivery',
        available: true,
      },
      {
        id: 'SSLCOMMERZ' as const,
        label: 'Card, mobile banking and internet banking',
        available: this.isSslCommerzConfigured(),
      },
      {
        id: 'BKASH' as const,
        label: 'bKash',
        available: this.isBkashConfigured(),
      },
    ];
  }

  async initiate(method: 'SSLCOMMERZ' | 'BKASH', order: GatewayOrder) {
    if (method === 'SSLCOMMERZ') return this.initiateSslCommerz(order);
    return this.initiateBkash(order);
  }

  async verifySslCommerzCallback(
    data: Record<string, string>,
    order: GatewayOrder,
  ): Promise<VerifiedPayment | null> {
    if (!this.isSslCommerzConfigured()) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'SSLCOMMERZ is not configured.',
      );
    }

    const valId = data.val_id;
    if (!valId || !this.verifySslHash(data)) return null;

    const baseUrl =
      this.env.SSLCOMMERZ_MODE === 'live'
        ? 'https://securepay.sslcommerz.com'
        : 'https://sandbox.sslcommerz.com';
    const validationUrl = new URL(
      '/validator/api/validationserverAPI.php',
      baseUrl,
    );
    validationUrl.searchParams.set('val_id', valId);
    validationUrl.searchParams.set('store_id', this.env.SSLCOMMERZ_STORE_ID!);
    validationUrl.searchParams.set(
      'store_passwd',
      this.env.SSLCOMMERZ_STORE_PASSWORD!,
    );
    validationUrl.searchParams.set('format', 'json');

    const result = await this.requestJson(validationUrl, { method: 'GET' });
    if (!isRecord(result)) return null;
    const transactionId =
      getString(result.bank_tran_id) ?? getString(result.val_id);
    if (
      (result.status !== 'VALID' && result.status !== 'VALIDATED') ||
      result.tran_id !== order.orderNumber ||
      result.currency_type !== 'BDT' ||
      takaToPoisha(result.amount) !== order.totalPoisha ||
      !transactionId
    ) {
      return null;
    }
    return { transactionId };
  }

  async verifyBkashCallback(
    paymentId: string,
    order: GatewayOrder,
  ): Promise<VerifiedPayment | null> {
    if (!this.isBkashConfigured()) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'bKash is not configured.',
      );
    }

    const token = await this.getBkashToken();
    const headers = this.bkashHeaders(token);
    try {
      const payload = await this.requestJson(
        this.bkashUrl('/payment/execute'),
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ paymentId }),
        },
      );
      if (isRecord(payload)) {
        const transactionId = hasExpectedPaymentDetails(
          payload,
          order,
          'merchantInvoiceNumber',
        );
        if (transactionId) return { transactionId };
      }
    } catch (executeError) {
      if (!(executeError instanceof HttpError)) throw executeError;
    }

    const query = await this.requestJson(this.bkashUrl('/query/payment'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ paymentId }),
    });
    if (!isRecord(query)) return null;
    const transactionId = hasExpectedPaymentDetails(
      query,
      order,
      'merchantInvoice',
    );
    return transactionId ? { transactionId } : null;
  }

  private isSslCommerzConfigured(): boolean {
    return Boolean(
      this.hasSecureCallbackUrl() &&
        this.env.SSLCOMMERZ_STORE_ID &&
        this.env.SSLCOMMERZ_STORE_PASSWORD,
    );
  }

  private isBkashConfigured(): boolean {
    return Boolean(
      this.hasSecureCallbackUrl() &&
        this.env.BKASH_APP_KEY &&
        this.env.BKASH_APP_SECRET &&
        this.env.BKASH_USERNAME &&
        this.env.BKASH_PASSWORD,
    );
  }

  private async initiateSslCommerz(
    order: GatewayOrder,
  ): Promise<GatewaySession> {
    if (!this.isSslCommerzConfigured()) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'SSLCOMMERZ is not configured. Choose cash on delivery or contact the store.',
      );
    }

    const apiBase =
      this.env.SSLCOMMERZ_MODE === 'live'
        ? 'https://securepay.sslcommerz.com'
        : 'https://sandbox.sslcommerz.com';
    const apiUrl = new URL('/gwprocess/v4/api.php', apiBase);
    const callbackBase = this.callbackUrl('/payments/sslcommerz');
    const form = new URLSearchParams({
      store_id: this.env.SSLCOMMERZ_STORE_ID!,
      store_passwd: this.env.SSLCOMMERZ_STORE_PASSWORD!,
      total_amount: poishaToTaka(order.totalPoisha),
      currency: 'BDT',
      tran_id: order.orderNumber,
      success_url: `${callbackBase}/success`,
      fail_url: `${callbackBase}/fail`,
      cancel_url: `${callbackBase}/cancel`,
      ipn_url: `${callbackBase}/ipn`,
      cus_name: order.shippingAddress.recipientName,
      cus_email: order.customerEmail ?? 'customer@nivara.example',
      cus_add1: order.shippingAddress.addressLine,
      cus_city: order.shippingAddress.district,
      cus_state: order.shippingAddress.division,
      cus_postcode: order.shippingAddress.postalCode ?? '0000',
      cus_country: 'Bangladesh',
      cus_phone: order.shippingAddress.phone,
      shipping_method: 'YES',
      ship_name: order.shippingAddress.recipientName,
      ship_add1: order.shippingAddress.addressLine,
      ship_city: order.shippingAddress.district,
      ship_state: order.shippingAddress.division,
      ship_postcode: order.shippingAddress.postalCode ?? '0000',
      ship_country: 'Bangladesh',
      product_name: order.items.map((item) => item.productName).join(', '),
      product_category: 'Modest fashion',
      product_profile: 'physical-goods',
      num_of_item: order.items
        .reduce((total, item) => total + item.quantity, 0)
        .toString(),
    });
    const response = await this.requestJson(apiUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!isRecord(response)) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'SSLCOMMERZ returned an invalid response.',
      );
    }
    const redirectUrl = getString(response.GatewayPageURL);
    if (!redirectUrl) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'SSLCOMMERZ could not start the payment session.',
      );
    }
    let gatewayUrl: URL;
    try {
      gatewayUrl = new URL(redirectUrl);
    } catch {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'SSLCOMMERZ returned an invalid payment URL.',
      );
    }
    if (
      gatewayUrl.protocol !== 'https:' ||
      !(
        gatewayUrl.hostname === 'sslcommerz.com' ||
        gatewayUrl.hostname.endsWith('.sslcommerz.com')
      )
    ) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'SSLCOMMERZ returned an unexpected payment URL.',
      );
    }
    return { redirectUrl, gatewayReference: order.orderNumber };
  }

  private async initiateBkash(order: GatewayOrder): Promise<GatewaySession> {
    if (!this.isBkashConfigured()) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'bKash is not configured. Choose cash on delivery or contact the store.',
      );
    }

    const token = await this.getBkashToken();
    const response = await this.requestJson(this.bkashUrl('/payment/create'), {
      method: 'POST',
      headers: this.bkashHeaders(token),
      body: JSON.stringify({
        payerReference: order.orderNumber,
        callbackURL: this.callbackUrl('/payments/bkash/callback'),
        amount: poishaToTaka(order.totalPoisha),
        currency: 'BDT',
        intent: 'sale',
        merchantInvoiceNumber: order.orderNumber,
      }),
    });
    if (!isRecord(response)) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'bKash returned an invalid response.',
      );
    }
    const paymentId = getString(response.paymentId);
    const redirectUrl = getString(response.bkashURL);
    if (!paymentId || !redirectUrl) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'bKash could not start the payment session.',
      );
    }
    let walletUrl: URL;
    try {
      walletUrl = new URL(redirectUrl);
    } catch {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'bKash returned an invalid payment URL.',
      );
    }
    if (
      walletUrl.protocol !== 'https:' ||
      !(
        walletUrl.hostname === 'bkash.com' ||
        walletUrl.hostname.endsWith('.bkash.com')
      )
    ) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'bKash returned an unexpected payment URL.',
      );
    }
    return { redirectUrl, gatewayReference: paymentId };
  }

  private async getBkashToken(): Promise<string> {
    if (
      this.cachedBkashToken &&
      this.cachedBkashToken.expiresAt > Date.now() + 30_000
    ) {
      return this.cachedBkashToken.value;
    }
    if (this.bkashTokenRequest) return this.bkashTokenRequest;

    this.bkashTokenRequest = (async () => {
      const response = await this.requestJson(
        this.bkashUrl('/auth/grant-token'),
        {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
            username: this.env.BKASH_USERNAME!,
            password: this.env.BKASH_PASSWORD!,
          },
          body: JSON.stringify({
            app_key: this.env.BKASH_APP_KEY!,
            app_secret: this.env.BKASH_APP_SECRET!,
          }),
        },
      );
      if (!isRecord(response) || typeof response.id_token !== 'string') {
        throw new HttpError(
          502,
          'PAYMENT_PROVIDER_ERROR',
          'bKash did not return an access token.',
        );
      }
      const expiresIn = Number(response.expires_in);
      this.cachedBkashToken = {
        value: response.id_token,
        expiresAt:
          Date.now() +
          (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) *
            1000,
      };
      return response.id_token;
    })();

    try {
      return await this.bkashTokenRequest;
    } finally {
      this.bkashTokenRequest = null;
    }
  }

  private bkashUrl(path: string): URL {
    return new URL(
      path.replace(/^\/+/, ''),
      `${this.env.BKASH_API_BASE_URL.replace(/\/+$/, '')}/`,
    );
  }

  private callbackUrl(path: string): string {
    const baseUrl = this.env.API_PUBLIC_URL;
    if (!baseUrl) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'Payment callbacks require a public HTTPS API URL.',
      );
    }
    return new URL(
      path.replace(/^\/+/, ''),
      `${baseUrl.replace(/\/+$/, '')}/`,
    ).toString();
  }

  private hasSecureCallbackUrl(): boolean {
    return (
      this.env.API_PUBLIC_URL !== undefined &&
      new URL(this.env.API_PUBLIC_URL).protocol === 'https:'
    );
  }

  private bkashHeaders(token: string): HeadersInit {
    return {
      authorization: token,
      'content-type': 'application/json',
      'x-app-key': this.env.BKASH_APP_KEY!,
    };
  }

  private async requestJson(
    url: URL,
    init: RequestInit,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetcher(url, {
        ...init,
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_UNAVAILABLE',
        'The payment provider could not be reached. Please try again.',
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'The payment provider returned an invalid response.',
      );
    }
    if (!response.ok) {
      throw new HttpError(
        502,
        'PAYMENT_PROVIDER_ERROR',
        'The payment provider could not complete the request.',
      );
    }
    return payload;
  }

  private verifySslHash(data: Record<string, string>): boolean {
    const verificationKeys = data.verify_key?.split(',').filter(Boolean);
    if (
      !verificationKeys ||
      verificationKeys.length === 0 ||
      !data.verify_sign ||
      !this.env.SSLCOMMERZ_STORE_PASSWORD
    ) {
      return false;
    }

    const values: Record<string, string> = {};
    for (const key of verificationKeys) {
      if (data[key] === undefined) return false;
      values[key] = data[key]!;
    }
    values.store_passwd = createHash('md5')
      .update(this.env.SSLCOMMERZ_STORE_PASSWORD)
      .digest('hex');
    const hashString = Object.entries(values)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, value]) => `${key}=${value}`)
      .join('&');
    const expected = Buffer.from(
      createHash('md5').update(hashString).digest('hex'),
      'hex',
    );
    const received = Buffer.from(data.verify_sign, 'hex');
    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    );
  }
}
