import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-300 bg-[#ebe8df] px-6 py-10 sm:px-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link className="text-lg font-semibold tracking-[0.3em]" href="/">
            NIVARA
          </Link>
          <p className="mt-2 text-sm text-stone-600">
            Thoughtful modestwear, made in Bangladesh.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="flex gap-6 text-sm">
          <Link className="hover:text-[#65704f]" href="/shop">
            Shop
          </Link>
          <Link className="hover:text-[#65704f]" href="/collections">
            Collections
          </Link>
          <Link className="hover:text-[#65704f]" href="/#our-approach">
            Our approach
          </Link>
        </nav>
      </div>
    </footer>
  );
}
