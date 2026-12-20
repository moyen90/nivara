'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  apiErrorResponseSchema,
  customerOrderSchema,
  type CustomerOrder,
} from '@nivara/validation';
import { useCart } from '@/components/cart-provider';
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

async function loadOrder(
  user: User,
  apiBaseUrl: string,
  orderNumber: string,
): Promise<CustomerOrder> {
  const token = await user.getIdToken();
  const response = await fetch(
    `${apiBaseUrl}/me/orders/${encodeURIComponent(orderNumber)}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    const parsedError = apiErrorResponseSchema.safeParse(payload);
    throw new Error(
      parsedError.success
        ? parsedError.data.error.message
        : `Could not load the order (${response.status}).`,
    );
  }
  const payload: unknown = responseData(await response.json());
  return customerOrderSchema.parse(payload);
}

export function CheckoutConfirmation({
  orderNumber,
  result,
}: {
  orderNumber: string;
  result: string;
}) {
  const { clearCart, isReady: cartReady } = useCart();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    try {
      const { auth, apiBaseUrl } = getFirebaseAuth();
      const unsubscribe = onAuthStateChanged(
        auth,
        (currentUser) => {
          if (!active) return;
          setUser(currentUser);
          setAuthReady(true);
          if (!currentUser || !orderNumber) {
            setLoading(false);
            return;
          }
          setLoading(true);
          void loadOrder(currentUser, apiBaseUrl, orderNumber)
            .then((loadedOrder) => {
              if (!active) return;
              setOrder(loadedOrder);
            })
            .catch((loadError: unknown) => {
              if (active) {
                setError(
                  loadError instanceof Error
                    ? loadError.message
                    : 'Could not load your order.',
                );
              }
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        },
        (authError) => {
          if (!active) return;
          setError(authError.message);
          setAuthReady(true);
          setLoading(false);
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
          : 'Order confirmation could not be configured.',
      );
      setAuthReady(true);
      setLoading(false);
      return () => {
        active = false;
      };
    }
  }, [orderNumber]);

  useEffect(() => {
    if (
      cartReady &&
      order &&
      (order.paymentMethod === 'CASH_ON_DELIVERY' ||
        order.paymentStatus === 'PAID')
    ) {
      clearCart();
    }
  }, [cartReady, clearCart, order]);

  if (loading || !authReady) {
    return (
      <main
        aria-busy="true"
        className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16"
      >
        <SkeletonStatus label="Loading order confirmation" />
        <section className="mx-auto max-w-2xl space-y-5 rounded-lg bg-[#ebe8df] p-6 sm:p-10">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-3/4 sm:h-12" />
          <Skeleton className="h-4 w-full" />
          <div className="space-y-4 border-y border-stone-300 py-5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="h-4 w-4/5" />
        </section>
      </main>
    );
  }

  const paid = order?.paymentStatus === 'PAID';
  const codConfirmed =
    order?.paymentMethod === 'CASH_ON_DELIVERY' &&
    order.status === 'CONFIRMED';

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <section className="mx-auto max-w-2xl rounded-lg bg-[#ebe8df] p-6 sm:p-10">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          Order status
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
          {paid || codConfirmed
            ? 'Thank you for your order'
            : 'Your order is being confirmed'}
        </h1>
        {error && (
          <p className="mt-5 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        {!error && authReady && !user && (
          <p className="mt-5 text-sm leading-6 text-stone-700">
            Sign in to view your order status.
          </p>
        )}
        {order && (
          <>
            <p className="mt-4 text-sm leading-6 text-stone-700">
              {paid
                ? 'Your payment has been verified and your order is confirmed.'
                : codConfirmed
                  ? 'Your order is confirmed. Please pay the delivery person when it arrives.'
                  : 'We have not received verified payment yet. Your order is not marked paid; please allow a moment and refresh this page.'}
            </p>
            <div className="mt-6 border-y border-stone-300 py-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span>Order number</span>
                <span className="font-medium">{order.orderNumber}</span>
              </div>
              <div className="mt-3 flex justify-between gap-2">
                <span>Payment</span>
                <span>
                  {order.paymentStatus === 'PAID'
                    ? 'Paid'
                    : order.paymentMethod === 'CASH_ON_DELIVERY'
                      ? 'Cash on delivery'
                      : 'Awaiting payment'}
                </span>
              </div>
              <div className="mt-3 flex justify-between gap-2 font-medium">
                <span>Total</span>
                <span>{formatPoisha(order.totalPoisha)}</span>
              </div>
            </div>
            <p className="mt-5 text-sm leading-6 text-stone-700">
              Delivering to {order.shippingAddress.recipientName} at{' '}
              {order.shippingAddress.addressLine},{' '}
              {order.shippingAddress.district}.
            </p>
          </>
        )}
        {!order && !loading && !error && !orderNumber && (
          <p className="mt-4 text-sm text-stone-700">
            No order number was provided.
          </p>
        )}
        {result && result !== 'returned' && (
          <p className="mt-4 text-xs text-stone-600">
            Payment provider return status: {result}. We only update payment
            status after server-side verification.
          </p>
        )}
        <div className="mt-7 flex flex-wrap gap-4">
          {!user && (
            <Link
              className="inline-flex min-h-11 items-center bg-[#65704f] px-5 text-sm text-white"
              href="/sign-in"
            >
              Sign in
            </Link>
          )}
          <Link
            className="inline-flex min-h-11 items-center border border-[#65704f] px-5 text-sm text-[#3d4632]"
            href="/shop"
          >
            Continue shopping
          </Link>
        </div>
      </section>
    </main>
  );
}
