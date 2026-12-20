'use client';

import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Skeleton } from '@/components/skeleton';

export function CustomerSignIn() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');

    setBusy(true);
    setError('');
    try {
      const { auth } = getFirebaseAuth();
      if (creatingAccount) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : 'Authentication failed.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setBusy(true);
    setError('');
    try {
      const { auth } = getFirebaseAuth();
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : 'Google sign-in failed.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-5 rounded-lg bg-white/70 p-6 sm:p-8"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div>
        <label className="text-sm font-medium" htmlFor="customer-email">
          Email address
        </label>
        <input
          autoComplete="email"
          className="mt-2 min-h-12 w-full border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          id="customer-email"
          name="email"
          required
          type="email"
        />
      </div>
      <div>
        <label className="text-sm font-medium" htmlFor="customer-password">
          Password
        </label>
        <input
          autoComplete={creatingAccount ? 'new-password' : 'current-password'}
          className="mt-2 min-h-12 w-full border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          id="customer-password"
          minLength={6}
          name="password"
          required
          type="password"
        />
      </div>
      {error && (
        <p className="text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
      <button
        className="min-h-12 w-full bg-[#65704f] px-5 text-sm font-medium text-white transition-colors hover:bg-[#515c3e] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
        disabled={busy}
        type="submit"
      >
        {busy ? (
          <>
            <Skeleton className="mx-auto h-4 w-24 bg-white/40" />
            <span className="sr-only">Signing in</span>
          </>
        ) : creatingAccount ? (
          'Create account'
        ) : (
          'Sign in'
        )}
      </button>
      <div className="flex items-center gap-4 text-xs text-stone-500">
        <span aria-hidden="true" className="h-px flex-1 bg-stone-300" />
        <span>or</span>
        <span aria-hidden="true" className="h-px flex-1 bg-stone-300" />
      </div>
      <button
        className="flex min-h-12 w-full items-center justify-center gap-3 border border-stone-300 bg-white px-5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
        disabled={busy}
        onClick={() => void handleGoogleSignIn()}
        type="button"
      >
        {busy ? (
          <>
            <Skeleton className="h-4 w-32" />
            <span className="sr-only">Signing in with Google</span>
          </>
        ) : (
          <>
            <svg
              aria-hidden="true"
              height="18"
              viewBox="0 0 48 48"
              width="18"
            >
              <path
                d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
                fill="#4285F4"
              />
              <path
                d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"
                fill="#34A853"
              />
              <path
                d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18Z"
                fill="#FBBC05"
              />
              <path
                d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </>
        )}
      </button>
      <p className="text-center text-sm text-stone-600">
        {creatingAccount ? 'Already have an account?' : 'New to Nivara?'}{' '}
        <button
          className="font-medium text-[#3d4632] underline underline-offset-4 hover:text-[#8b604b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
          onClick={() => {
            setCreatingAccount((current) => !current);
            setError('');
          }}
          type="button"
        >
          {creatingAccount ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </form>
  );
}
