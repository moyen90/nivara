'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/components/cart-provider';
import { formatPoisha } from '@/lib/money';
import { Skeleton, SkeletonStatus } from '@/components/skeleton';

export function CartView() {
  const { items, itemCount, isReady, error, updateQuantity, removeItem } =
    useCart();

  if (!isReady) {
    return (
      <main
        aria-busy="true"
        className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16"
      >
        <SkeletonStatus label="Loading your cart" />
        <div className="border-b border-stone-300 pb-6">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-4 h-10 w-56" />
          <Skeleton className="mt-3 h-4 w-24" />
        </div>
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px] lg:gap-16">
          <ul className="divide-y divide-stone-300">
            {[0, 1, 2].map((item) => (
              <li className="flex gap-4 py-5 first:pt-0 sm:gap-6" key={item}>
                <Skeleton className="aspect-[4/5] w-24 shrink-0 sm:w-32" />
                <div className="flex flex-1 flex-col gap-3 pt-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </li>
            ))}
          </ul>
          <aside className="h-fit space-y-4 bg-[#ebe8df] p-5 sm:p-6">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-12 w-full" />
          </aside>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-7xl items-center px-6 py-12 sm:px-10 sm:py-16">
        <section
          aria-labelledby="cart-title"
          className="mx-auto w-full max-w-xl text-center"
        >
          <svg
            aria-hidden="true"
            className="mx-auto text-[#65704f]"
            fill="none"
            height="40"
            viewBox="0 0 24 24"
            width="40"
          >
            <path
              d="M5 8h14l1 13H4L5 8Z"
              stroke="currentColor"
              strokeLinejoin="round"
              strokeWidth="1.4"
            />
            <path
              d="M9 9V6a3 3 0 0 1 6 0v3"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.4"
            />
          </svg>
          <p className="mt-6 text-xs uppercase tracking-[0.2em] text-[#65704f]">
            Your bag
          </p>
          <h1 className="mt-3 font-serif text-4xl" id="cart-title">
            Your cart is waiting
          </h1>
          <p className="mt-4 text-sm leading-6 text-stone-600">
            Your cart is empty for now. Take a look at the latest pieces and
            find something that feels like you.
          </p>
          {error && (
            <p className="mt-4 text-sm text-red-800" role="alert">
              {error}
            </p>
          )}
          <Link
            className="mt-7 inline-flex min-h-12 items-center justify-center bg-[#65704f] px-6 text-sm font-medium text-white transition-colors hover:bg-[#515c3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
            href="/shop"
          >
            Explore the shop
          </Link>
        </section>
      </main>
    );
  }

  const subtotal = items.reduce(
    (total, item) => total + BigInt(item.pricePoisha) * BigInt(item.quantity),
    0n,
  );

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <div className="border-b border-stone-300 pb-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          Your bag
        </p>
        <h1 className="mt-3 font-serif text-4xl">Shopping cart</h1>
        <p className="mt-2 text-sm text-stone-600">
          {itemCount} {itemCount === 1 ? 'piece' : 'pieces'}
        </p>
      </div>

      {error && (
        <p className="mt-5 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px] lg:gap-16">
        <ul className="divide-y divide-stone-300">
          {items.map((item) => (
            <li
              className="flex gap-4 py-5 first:pt-0 sm:gap-6"
              key={`${item.productId}-${item.variantId}`}
            >
              <Link
                aria-label={`View ${item.name}`}
                className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-[#e6e2d8] sm:w-32"
                href={`/products/${item.slug}`}
              >
                {item.imageUrl ? (
                  <Image
                    alt={item.imageAlt}
                    className="object-cover"
                    fill
                    sizes="(max-width: 640px) 96px, 128px"
                    src={item.imageUrl}
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-xs uppercase tracking-[0.15em] text-[#65704f]">
                    Nivara
                  </span>
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 sm:flex-row">
                <div>
                  <p className="text-xs uppercase tracking-[0.12em] text-stone-500">
                    {item.categoryName}
                  </p>
                  <Link
                    className="mt-1 inline-block font-medium hover:text-[#65704f]"
                    href={`/products/${item.slug}`}
                  >
                    {item.name}
                  </Link>
                  <p className="mt-2 text-xs leading-5 text-stone-600">
                    {[item.variantName, item.size, item.color]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end sm:self-start">
                  <div
                    aria-label={`Quantity: ${item.quantity}`}
                    className="flex items-center border border-stone-300"
                  >
                    <button
                      aria-label={`Decrease ${item.name} quantity`}
                      className="size-9 text-lg text-[#3d4632] hover:bg-[#ebe8df] disabled:opacity-40"
                      disabled={item.quantity <= 1}
                      onClick={() =>
                        updateQuantity(
                          item.productId,
                          item.variantId,
                          item.quantity - 1,
                        )
                      }
                      type="button"
                    >
                      −
                    </button>
                    <span className="min-w-8 text-center text-sm">
                      {item.quantity}
                    </span>
                    <button
                      aria-label={`Increase ${item.name} quantity`}
                      className="size-9 text-lg text-[#3d4632] hover:bg-[#ebe8df]"
                      onClick={() =>
                        updateQuantity(
                          item.productId,
                          item.variantId,
                          item.quantity + 1,
                        )
                      }
                      type="button"
                    >
                      +
                    </button>
                  </div>
                  <p className="min-w-20 text-right text-sm">
                    {formatPoisha(
                      (
                        BigInt(item.pricePoisha) * BigInt(item.quantity)
                      ).toString(),
                    )}
                  </p>
                  <button
                    className="text-xs text-stone-500 underline underline-offset-4 hover:text-[#8b604b]"
                    onClick={() => removeItem(item.productId, item.variantId)}
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit bg-[#ebe8df] p-5 sm:p-6">
          <h2 className="font-serif text-2xl">Order summary</h2>
          <div className="mt-5 flex justify-between border-t border-stone-300 pt-4 text-sm">
            <span>Subtotal</span>
            <span>{formatPoisha(subtotal.toString())}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-stone-600">
            Add your delivery address and choose a payment method at checkout.
          </p>
          <Link
            className="mt-6 flex min-h-12 w-full items-center justify-center bg-[#65704f] px-5 text-sm font-medium text-white transition-colors hover:bg-[#515c3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
            href="/checkout"
          >
            Continue to checkout
          </Link>
          <Link
            className="mt-4 block text-center text-sm text-[#3d4632] underline underline-offset-4 hover:text-[#8b604b]"
            href="/shop"
          >
            Continue shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}
