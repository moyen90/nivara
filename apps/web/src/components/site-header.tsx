import Link from 'next/link';

const links = [
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/#our-approach', label: 'Our approach' },
];

export function SiteHeader() {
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
        <Link
          className="order-2 rounded-full border border-[#65704f] px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#3d4632] transition-colors hover:bg-[#65704f] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f] sm:order-3"
          href="/admin"
        >
          Admin
        </Link>
      </div>
    </header>
  );
}
