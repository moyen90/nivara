'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signOut } from 'firebase/auth';
import { useAuth } from '@/components/auth-provider';
import { useCart } from '@/components/cart-provider';
import { getFirebaseAuth } from '@/lib/firebase-client';

const links = [
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/#our-approach', label: 'Our approach' },
];

export function SiteHeader() {
  const { user, displayName } = useAuth();
  const { itemCount } = useCart();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountError, setAccountError] = useState('');

  async function handleSignOut() {
    setAccountError('');
    try {
      const { auth } = getFirebaseAuth();
      await signOut(auth);
    } catch (signOutError) {
      setAccountError(
        signOutError instanceof Error
          ? signOutError.message
          : 'Could not sign out.',
      );
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#f5f2eb]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-4 sm:px-8">
        <Link
          aria-label="Nivara home"
          className="shrink-0 text-lg font-semibold tracking-[0.3em]"
          href="/"
        >
          NIVARA
        </Link>
        <nav
          aria-label="Main navigation"
          className="order-3 flex w-full items-center gap-6 overflow-x-auto text-sm text-stone-700 sm:order-2 sm:w-auto"
        >
          {links.map(({ href, label }) => (
            <Link
              className="shrink-0 py-1 transition-colors hover:text-[#65704f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]"
              href={href}
              key={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="order-2 flex shrink-0 items-center gap-3 sm:order-3">
          {user ? (
            <div className="relative">
              <button
                aria-controls="account-menu"
                aria-expanded={accountMenuOpen}
                aria-label="Your account"
                className="inline-flex size-10 items-center justify-center rounded-full border border-[#65704f] text-[#3d4632] transition-colors hover:bg-[#65704f] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]"
                onClick={() => {
                  setAccountMenuOpen((open) => !open);
                  setAccountError('');
                }}
                title="Your account"
                type="button"
              >
                <svg
                  aria-hidden="true"
                  fill="none"
                  height="21"
                  viewBox="0 0 24 24"
                  width="21"
                >
                  <circle
                    cx="12"
                    cy="8"
                    r="3.25"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M5.5 20a6.5 6.5 0 0 1 13 0"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="1.5"
                  />
                </svg>
              </button>
              {accountMenuOpen && (
                <div
                  className="absolute right-0 top-full z-40 mt-2 w-64 border border-stone-200 bg-[#f5f2eb] p-4 shadow-lg"
                  id="account-menu"
                >
                  <p className="text-sm font-medium text-stone-800">
                    {displayName?.trim() ||
                      user.displayName?.trim() ||
                      'Your account'}
                  </p>
                  {user.email && (
                    <p className="mt-1 break-all text-xs text-stone-600">
                      {user.email}
                    </p>
                  )}
                  {accountError && (
                    <p className="mt-3 text-xs text-red-800" role="alert">
                      {accountError}
                    </p>
                  )}
                  <Link
                    className="mt-4 block text-sm text-[#3d4632] underline underline-offset-4 hover:text-[#8b604b]"
                    href="/profile"
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    Settings
                  </Link>
                  <button
                    className="mt-3 text-sm text-[#3d4632] underline underline-offset-4 hover:text-[#8b604b]"
                    onClick={() => void handleSignOut()}
                    type="button"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              className="rounded-full border border-[#65704f] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[#3d4632] transition-colors hover:bg-[#65704f] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f] sm:px-4 sm:text-xs"
              href="/sign-in"
              onClick={(event) => {
                const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                event.preventDefault();
                if (currentPath.startsWith('/sign-in')) return;
                window.location.assign(
                  `/sign-in?next=${encodeURIComponent(currentPath)}`,
                );
              }}
            >
              Sign in
            </Link>
          )}
          <Link
            aria-label={
              itemCount === 1
                ? 'Shopping cart, 1 item'
                : `Shopping cart, ${itemCount} items`
            }
            className="relative inline-flex size-10 items-center justify-center text-[#3d4632] transition-colors hover:text-[#65704f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
            href="/cart"
          >
            <svg
              aria-hidden="true"
              fill="none"
              height="22"
              viewBox="0 0 24 24"
              width="22"
            >
              <path
                d="M5 8h14l1 13H4L5 8Z"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
              <path
                d="M9 9V6a3 3 0 0 1 6 0v3"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.5"
              />
            </svg>
            {itemCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0 top-0 flex size-4 items-center justify-center rounded-full bg-[#8b604b] text-[9px] text-white"
              >
                {itemCount > 9 ? '9+' : itemCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
