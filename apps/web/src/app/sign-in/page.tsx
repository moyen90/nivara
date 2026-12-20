import { CustomerSignIn } from '@/components/customer-sign-in';

export default function SignInPage() {
  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <div className="mx-auto max-w-lg">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          Your Nivara account
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
          Sign in or join us
        </h1>
        <p className="mt-4 mb-8 text-sm leading-6 text-stone-600">
          Sign in to your account or create one to get started.
        </p>
        <CustomerSignIn />
      </div>
    </main>
  );
}
