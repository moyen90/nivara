'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  onIdTokenChanged,
  type User,
} from 'firebase/auth';
import {
  apiErrorResponseSchema,
  checkoutConfigurationSchema,
  checkoutOrderResponseSchema,
  createAddressSchema,
  customerAddressSchema,
  type CheckoutConfiguration,
  type CustomerAddress,
} from '@nivara/validation';
import { useCart } from '@/components/cart-provider';
import { useProtectedPageReadiness } from '@/components/app-shell';
import { formatPoisha } from '@/lib/money';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Skeleton, SkeletonStatus } from '@/components/skeleton';

function responseData(value: unknown): unknown {
  return typeof value === 'object' &&
    value !== null &&
    'data' in value
    ? value.data
    : null;
}

async function responseError(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = apiErrorResponseSchema.safeParse(payload);
  return parsed.success
    ? parsed.data.error.message
    : `Request failed (${response.status})`;
}

async function authorizedRequest(
  idToken: string,
  apiBaseUrl: string,
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('content-type', 'application/json');
  headers.set('authorization', `Bearer ${idToken}`);
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });
  if (!response.ok) throw new Error(await responseError(response));
  if (response.status === 204) return null;
  return responseData(await response.json());
}

async function publicRequest(
  apiBaseUrl: string,
  path: string,
): Promise<unknown> {
  const response = await fetch(`${apiBaseUrl}${path}`);
  if (!response.ok) throw new Error(await responseError(response));
  return responseData(await response.json());
}

const initialAddress = {
  recipientName: '',
  phone: '',
  division: '',
  district: '',
  upazilaThana: '',
  area: '',
  addressLine: '',
  postalCode: '',
};

function CheckoutLoadingSkeleton() {
  return (
    <main
      aria-busy="true"
      className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16"
    >
      <SkeletonStatus label="Loading checkout" />
      <div className="border-b border-stone-300 pb-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-10 w-48 sm:h-12 sm:w-64" />
        <Skeleton className="mt-3 h-4 w-56" />
      </div>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[1fr_360px] lg:gap-16">
        <div className="space-y-8">
          {[0, 1, 2].map((section) => (
            <section className="space-y-4" key={section}>
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-64 max-w-full" />
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            </section>
          ))}
        </div>
        <aside className="space-y-4 bg-[#ebe8df] p-5 sm:p-6">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-12 w-full" />
        </aside>
      </div>
    </main>
  );
}

export function CheckoutView() {
  const router = useRouter();
  const { items, isReady, clearCart } = useCart();
  const {
    markReady: markProtectedPageReady,
    markLoading: markProtectedPageLoading,
  } = useProtectedPageReadiness();
  const [user, setUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [configuration, setConfiguration] =
    useState<CheckoutConfiguration | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addingAddress, setAddingAddress] = useState(false);
  const [address, setAddress] = useState(initialAddress);
  const [customerEmail, setCustomerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<'CASH_ON_DELIVERY' | 'SSLCOMMERZ' | 'BKASH'>('CASH_ON_DELIVERY');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let lastUserId: string | null | undefined;
    let dataRequestId = 0;
    try {
      const { auth, apiBaseUrl: baseUrl } = getFirebaseAuth();
      setApiBaseUrl(baseUrl);
      const unsubscribe = onIdTokenChanged(
        auth,
        (currentUser) => {
          if (!active) return;
          const currentUserId = currentUser?.uid ?? null;
          const userChanged = currentUserId !== lastUserId;
          lastUserId = currentUserId;
          const requestId = userChanged ? ++dataRequestId : dataRequestId;
          setUser(currentUser);
          setCustomerEmail(currentUser?.email ?? '');
          if (userChanged) {
            setIdToken(null);
            setLoading(true);
            markProtectedPageLoading();
          }
          void (async () => {
            try {
              const token = currentUser
                ? await currentUser.getIdToken()
                : null;
              if (!active) return;
              setIdToken(token);
              setAuthReady(true);
              if (!userChanged || requestId !== dataRequestId) return;
              setError('');
              const [configPayload, addressesPayload] = await Promise.all([
                publicRequest(baseUrl, '/checkout/config'),
                token
                  ? authorizedRequest(token, baseUrl, '/me/addresses')
                  : Promise.resolve([]),
              ]);
              const parsedConfig =
                checkoutConfigurationSchema.safeParse(configPayload);
              const parsedAddresses = Array.isArray(addressesPayload)
                ? addressesPayload.map((item) =>
                    customerAddressSchema.safeParse(item),
                  )
                : [];
              if (
                !parsedConfig.success ||
                parsedAddresses.some((result) => !result.success)
              ) {
                throw new Error('The checkout API returned invalid data.');
              }
              if (!active || requestId !== dataRequestId) return;
              setConfiguration(parsedConfig.data);
              const customerAddresses = parsedAddresses.map((result) => {
                if (!result.success) {
                  throw new Error('The address data could not be validated.');
                }
                return result.data;
              });
              setAddresses(customerAddresses);
              const defaultAddress =
                customerAddresses.find((item) => item.isDefault) ??
                customerAddresses[0];
              setSelectedAddressId(defaultAddress?.id ?? '');
              setAddingAddress(customerAddresses.length === 0);
            } catch (loadError) {
              if (active && requestId === dataRequestId) {
                setError(
                  loadError instanceof Error
                    ? loadError.message
                    : 'Could not load checkout details.',
                );
                setAuthReady(true);
              }
            } finally {
              if (active && requestId === dataRequestId && userChanged) {
                setLoading(false);
                markProtectedPageReady();
              }
            }
          })();
        },
        (authError) => {
          if (!active) return;
          setIdToken(null);
          setError(authError.message);
          setAuthReady(true);
          setLoading(false);
          markProtectedPageReady();
        },
      );
      return () => {
        active = false;
        unsubscribe();
      };
    } catch (configurationError) {
      setError(
        configurationError instanceof Error
          ? configurationError.message
          : 'Checkout could not be configured.',
      );
      setAuthReady(true);
      setLoading(false);
      markProtectedPageReady();
      return () => {
        active = false;
      };
    }
  }, [markProtectedPageLoading, markProtectedPageReady]);

  useEffect(() => {
    if (authReady && !loading && !user && items.length > 0) {
      router.replace('/sign-in?next=%2Fcheckout');
    }
  }, [authReady, items.length, loading, router, user]);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total + BigInt(item.pricePoisha) * BigInt(item.quantity),
        0n,
      ),
    [items],
  );
  const selectedAddress = addresses.find(
    (item) => item.id === selectedAddressId,
  );
  const district = addingAddress
    ? address.district
    : (selectedAddress?.district ?? '');
  const deliveryFee = configuration
    ? BigInt(
        district.trim().toLowerCase() === 'dhaka'
          ? configuration.deliveryFees.insideDhakaDeliveryFeePoisha
          : configuration.deliveryFees.outsideDhakaDeliveryFeePoisha,
      )
    : 0n;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !idToken || !apiBaseUrl) {
      setError('Your sign-in session is not ready. Please sign in again.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const currentToken = await user.getIdToken();
      setIdToken(currentToken);
      let addressId = selectedAddressId;
      if (addingAddress) {
        const addressInput = createAddressSchema.parse({
          ...address,
          label: 'Checkout',
          postalCode: address.postalCode.trim() || null,
          isDefault: true,
        });
        const createdAddress = customerAddressSchema.parse(
          await authorizedRequest(currentToken, apiBaseUrl, '/me/addresses', {
            method: 'POST',
            body: JSON.stringify(addressInput),
          }),
        );
        setAddresses((currentAddresses) => [
          createdAddress,
          ...currentAddresses.filter(
            (savedAddress) => savedAddress.id !== createdAddress.id,
          ),
        ]);
        setSelectedAddressId(createdAddress.id);
        setAddingAddress(false);
        addressId = createdAddress.id;
      }

      const orderPayload = await authorizedRequest(
        currentToken,
        apiBaseUrl,
        '/checkout/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            addressId,
            customerEmail: customerEmail.trim(),
            paymentMethod,
            items: items.map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              quantity: item.quantity,
              expectedPricePoisha: item.pricePoisha,
            })),
          }),
        },
      );
      const result = checkoutOrderResponseSchema.parse(orderPayload);
      if (paymentMethod === 'CASH_ON_DELIVERY') {
        clearCart();
        router.push(
          `/checkout/confirmation?orderNumber=${encodeURIComponent(result.order.orderNumber)}`,
        );
        return;
      }
      if (!result.redirectUrl) {
        throw new Error('The payment provider did not return a checkout URL.');
      }
      window.location.assign(result.redirectUrl);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not place your order.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!isReady || !authReady || loading) {
    return <CheckoutLoadingSkeleton />;
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
        <h1 className="font-serif text-4xl">Your cart is empty</h1>
        <Link className="mt-5 inline-block text-sm underline" href="/shop">
          Return to the shop
        </Link>
      </main>
    );
  }

  if (!user) {
    return <CheckoutLoadingSkeleton />;
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <div className="border-b border-stone-300 pb-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          Your Nivara order
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Checkout</h1>
        <p className="mt-3 text-sm text-stone-600">
          Signed in as {user.email ?? 'your account'}
        </p>
      </div>

      {error && (
        <p
          className="mt-6 border border-red-300 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <form
        className="mt-8 grid items-start gap-10 lg:grid-cols-[1fr_360px] lg:gap-16"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="space-y-8">
          <section aria-labelledby="delivery-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl" id="delivery-title">
                  Delivery address
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  We deliver within Bangladesh. New addresses are saved to
                  your account for next time.
                </p>
              </div>
              {addresses.length > 0 && (
                <button
                  className="text-sm text-[#3d4632] underline underline-offset-4"
                  onClick={() => setAddingAddress((current) => !current)}
                  type="button"
                >
                  {addingAddress ? 'Use a saved address' : 'Add a new address'}
                </button>
              )}
            </div>

            {addresses.length > 0 && !addingAddress && (
              <div className="mt-4 space-y-3">
                {addresses.map((savedAddress) => (
                  <label
                    className={`block cursor-pointer border p-4 ${
                      selectedAddressId === savedAddress.id
                        ? 'border-[#65704f] bg-[#f1f0e9]'
                        : 'border-stone-300 bg-white'
                    }`}
                    key={savedAddress.id}
                  >
                    <span className="flex items-start gap-3">
                      <input
                        checked={selectedAddressId === savedAddress.id}
                        className="mt-1 accent-[#65704f]"
                        name="savedAddress"
                        onChange={() =>
                          setSelectedAddressId(savedAddress.id)
                        }
                        required
                        type="radio"
                        value={savedAddress.id}
                      />
                      <span className="text-sm leading-6">
                        <span className="font-medium">
                          {savedAddress.label || savedAddress.recipientName}
                          {savedAddress.isDefault ? ' · Default' : ''}
                        </span>
                        <br />
                        {savedAddress.recipientName} · {savedAddress.phone}
                        <br />
                        {savedAddress.addressLine}, {savedAddress.area},{' '}
                        {savedAddress.upazilaThana}, {savedAddress.district},{' '}
                        {savedAddress.division}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            {addingAddress && (
              <div className="mt-5 grid gap-4 rounded-lg border border-stone-300 bg-white p-5 sm:grid-cols-2 sm:p-6">
                <label className="text-sm sm:col-span-2" htmlFor="recipient">
                  Recipient name
                  <input
                    autoComplete="name"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="recipient"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        recipientName: event.target.value,
                      }))
                    }
                    required
                    value={address.recipientName}
                  />
                </label>
                <label className="text-sm" htmlFor="phone">
                  Bangladesh mobile number
                  <input
                    autoComplete="tel"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="phone"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        phone: event.target.value,
                      }))
                    }
                    placeholder="+8801XXXXXXXXX"
                    required
                    type="tel"
                    value={address.phone}
                  />
                </label>
                <label className="text-sm" htmlFor="division">
                  Division
                  <input
                    autoComplete="address-level1"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="division"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        division: event.target.value,
                      }))
                    }
                    required
                    value={address.division}
                  />
                </label>
                <label className="text-sm" htmlFor="district">
                  District
                  <input
                    autoComplete="address-level2"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="district"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        district: event.target.value,
                      }))
                    }
                    required
                    value={address.district}
                  />
                </label>
                <label className="text-sm" htmlFor="upazila">
                  Upazila / Thana
                  <input
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="upazila"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        upazilaThana: event.target.value,
                      }))
                    }
                    required
                    value={address.upazilaThana}
                  />
                </label>
                <label className="text-sm" htmlFor="area">
                  Area / locality
                  <input
                    autoComplete="address-level3"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="area"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        area: event.target.value,
                      }))
                    }
                    required
                    value={address.area}
                  />
                </label>
                <label className="text-sm" htmlFor="address-line">
                  House, road, and street address
                  <input
                    autoComplete="street-address"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="address-line"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        addressLine: event.target.value,
                      }))
                    }
                    required
                    value={address.addressLine}
                  />
                </label>
                <label className="text-sm" htmlFor="postal-code">
                  Postal code (optional)
                  <input
                    autoComplete="postal-code"
                    className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                    id="postal-code"
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        postalCode: event.target.value,
                      }))
                    }
                    value={address.postalCode}
                  />
                </label>
              </div>
            )}
          </section>

          <section aria-labelledby="payment-title">
            <h2 className="font-serif text-2xl" id="payment-title">
              Payment method
            </h2>
            <div className="mt-4 space-y-3">
              {configuration?.paymentMethods.map((method) => (
                <label
                  className={`block border p-4 ${
                    method.available
                      ? 'cursor-pointer border-stone-300 bg-white'
                      : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-500'
                  }`}
                  key={method.id}
                >
                  <span className="flex items-start gap-3">
                    <input
                      checked={paymentMethod === method.id}
                      className="mt-1 accent-[#65704f]"
                      disabled={!method.available}
                      name="paymentMethod"
                      onChange={() => setPaymentMethod(method.id)}
                      required
                      type="radio"
                      value={method.id}
                    />
                    <span>
                      <span className="block text-sm font-medium">
                        {method.label}
                      </span>
                      {!method.available && (
                        <span className="mt-1 block text-xs">
                          Temporarily unavailable
                        </span>
                      )}
                      {method.id === 'CASH_ON_DELIVERY' && (
                        <span className="mt-1 block text-xs text-stone-600">
                          Pay the delivery person when your order arrives.
                        </span>
                      )}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <label className="block text-sm" htmlFor="customer-email">
            Order confirmation email
            <input
              autoComplete="email"
              className="mt-2 min-h-12 w-full border border-stone-300 bg-white px-3 sm:max-w-md"
              id="customer-email"
              onChange={(event) => setCustomerEmail(event.target.value)}
              required
              type="email"
              value={customerEmail}
            />
          </label>
        </div>

        <aside className="h-fit bg-[#ebe8df] p-5 sm:p-6">
          <h2 className="font-serif text-2xl">Order summary</h2>
          <ul className="mt-5 divide-y divide-stone-300 border-y border-stone-300">
            {items.map((item) => (
              <li
                className="flex justify-between gap-4 py-3 text-sm"
                key={`${item.productId}-${item.variantId}`}
              >
                <span className="min-w-0">
                  {item.name}
                  <span className="block text-xs text-stone-600">
                    {item.variantName} × {item.quantity}
                  </span>
                </span>
                <span className="shrink-0">
                  {formatPoisha(
                    (
                      BigInt(item.pricePoisha) * BigInt(item.quantity)
                    ).toString(),
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between text-sm">
            <span>Subtotal</span>
            <span>{formatPoisha(subtotal.toString())}</span>
          </div>
          <div className="mt-3 flex justify-between gap-3 text-sm">
            <span>
              Delivery
              {district
                ? district.trim().toLowerCase() === 'dhaka'
                  ? ' · Inside Dhaka'
                  : ' · Outside Dhaka'
                : ''}
            </span>
            <span>{formatPoisha(deliveryFee.toString())}</span>
          </div>
          <div className="mt-4 flex justify-between border-t border-stone-300 pt-4 font-medium">
            <span>Total</span>
            <span>{formatPoisha((subtotal + deliveryFee).toString())}</span>
          </div>
          <button
            className="mt-6 min-h-12 w-full bg-[#65704f] px-5 text-sm font-medium text-white transition-colors hover:bg-[#515c3e] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={busy || !configuration || !idToken}
            type="submit"
          >
            {busy
              ? (
                <>
                  <Skeleton className="mx-auto h-4 w-28 bg-white/40" />
                  <span className="sr-only">Processing order</span>
                </>
              )
              : paymentMethod === 'CASH_ON_DELIVERY'
                ? 'Place order'
                : 'Continue to payment'}
          </button>
          <p className="mt-3 text-xs leading-5 text-stone-600">
            Your final delivery fee and total are confirmed by the server when
            you place your order.
          </p>
        </aside>
      </form>
    </main>
  );
}
