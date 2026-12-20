'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { useCart } from '@/components/cart-provider';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Skeleton, SkeletonStatus } from '@/components/skeleton';
import { getSignedInDestination } from '@/lib/auth-navigation';

interface ProtectedPageReadiness {
  markReady: () => void;
  markLoading: () => void;
}

const ProtectedPageReadyContext =
  createContext<ProtectedPageReadiness | null>(null);

export function useProtectedPageReadiness(): ProtectedPageReadiness {
  const readiness = useContext(ProtectedPageReadyContext);
  if (!readiness) {
    throw new Error(
      'useProtectedPageReadiness must be used within the app shell.',
    );
  }
  return readiness;
}

function AppLoadingSkeleton() {
  return (
    <div aria-busy="true" className="flex min-h-screen flex-col">
      <SkeletonStatus label="Loading Nivara" />
      <header
        aria-hidden="true"
        className="border-b border-stone-200/80 bg-[#f5f2eb]/95"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-4 sm:px-8">
          <Skeleton className="h-6 w-36 shrink-0" />
          <div className="order-3 flex w-full items-center gap-6 sm:order-2 sm:w-auto">
            <Skeleton className="h-4 w-10 shrink-0" />
            <Skeleton className="h-4 w-20 shrink-0" />
            <Skeleton className="h-4 w-24 shrink-0" />
          </div>
          <div className="order-2 flex shrink-0 items-center gap-3 sm:order-3">
            <Skeleton className="h-10 w-20 rounded-full sm:w-24" />
            <Skeleton className="size-10 rounded-full" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-12 sm:px-10 sm:py-16">
        <div className="border-b border-stone-300 pb-6">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-10 w-56 sm:h-12 sm:w-72" />
          <Skeleton className="mt-3 h-4 w-40" />
        </div>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div className="space-y-3" key={item}>
              <Skeleton className="aspect-[4/5] w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
      </main>
      <footer
        aria-hidden="true"
        className="border-t border-stone-300 bg-[#ebe8df] px-6 py-10 sm:px-10"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="mt-3 h-4 w-56" />
          </div>
          <div className="flex gap-6">
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </footer>
    </div>
  );
}

function AppPageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    user,
    idToken,
    syncError,
    retrySync,
    isReady: authReady,
  } = useAuth();
  const { isReady: cartReady } = useCart();
  const [readyPathname, setReadyPathname] = useState<string | null>(null);
  const isProtectedRoute = pathname === '/profile' || pathname === '/checkout';
  const protectedPageReady = readyPathname === pathname;
  const markProtectedPageReady = useCallback(() => {
    setReadyPathname(pathname);
  }, [pathname]);
  const markProtectedPageLoading = useCallback(() => {
    setReadyPathname((readyPath) =>
      readyPath === pathname ? null : readyPath,
    );
  }, [pathname]);
  const redirectSignedInUser =
    authReady &&
    cartReady &&
    Boolean(user) &&
    !syncError &&
    pathname === '/sign-in';
  const redirectSignedOutUser =
    authReady && cartReady && !user && isProtectedRoute;
  const protectedRouteWithoutToken =
    authReady && cartReady && Boolean(user) && !idToken && isProtectedRoute;

  useEffect(() => {
    if (redirectSignedInUser) {
      router.replace(getSignedInDestination());
    } else if (redirectSignedOutUser) {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, redirectSignedInUser, redirectSignedOutUser, router]);

  if (authReady && syncError) {
    return (
      <AppPageLayout>
        <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-1 items-center px-6 py-12 sm:px-10">
          <section className="w-full border border-stone-300 bg-white p-6 sm:p-8">
            <h1 className="font-serif text-2xl">Could not sync your account</h1>
            <p className="mt-3 text-sm text-red-800" role="alert">
              {syncError}
            </p>
            <button
              className="mt-5 min-h-11 bg-[#65704f] px-5 text-sm text-white"
              onClick={retrySync}
              type="button"
            >
              Retry account sync
            </button>
          </section>
        </main>
      </AppPageLayout>
    );
  }

  if (protectedRouteWithoutToken) {
    return (
      <AppPageLayout>
        <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-1 items-center px-6 py-12 sm:px-10">
          <section className="w-full border border-stone-300 bg-white p-6 sm:p-8">
            <h1 className="font-serif text-2xl">Session verification failed</h1>
            <p className="mt-3 text-sm text-stone-600" role="alert">
              We could not verify your Firebase sign-in token. Reload the page to
              try again before accessing this page.
            </p>
            <button
              className="mt-5 min-h-11 bg-[#65704f] px-5 text-sm text-white"
              onClick={() => window.location.reload()}
              type="button"
            >
              Try again
            </button>
          </section>
        </main>
      </AppPageLayout>
    );
  }

  const appLoading =
    !authReady ||
    !cartReady ||
    redirectSignedInUser ||
    redirectSignedOutUser;
  const canRenderChildren = !appLoading;
  const protectedPageLoading =
    canRenderChildren && isProtectedRoute && !protectedPageReady;

  return (
    <ProtectedPageReadyContext.Provider
      value={{
        markReady: markProtectedPageReady,
        markLoading: markProtectedPageLoading,
      }}
    >
      {(appLoading || protectedPageLoading) && <AppLoadingSkeleton />}
      {canRenderChildren && (
        <div
          aria-hidden={protectedPageLoading || undefined}
          className={
            protectedPageLoading ? 'invisible h-0 overflow-hidden' : undefined
          }
        >
          <AppPageLayout>{children}</AppPageLayout>
        </div>
      )}
    </ProtectedPageReadyContext.Provider>
  );
}
