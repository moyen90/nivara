import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import { getPublicCategories, getPublicProducts } from '@/lib/catalog-api';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [categoriesResult, productsResult] = await Promise.allSettled([
    getPublicCategories(),
    getPublicProducts({ limit: 4, sort: 'newest' }),
  ]);
  const categories =
    categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];
  const products =
    productsResult.status === 'fulfilled' ? productsResult.value.data : [];

  return (
    <main className="min-h-screen">
      <section
        aria-labelledby="hero-title"
        className="relative mx-4 mt-4 flex min-h-[72vh] items-center overflow-hidden bg-[#e6e2d8] px-7 py-16 sm:mx-8 sm:px-14 lg:mx-auto lg:mt-6 lg:max-w-7xl lg:px-20"
      >
        <div
          aria-hidden="true"
          className="absolute -right-20 top-1/2 h-[28rem] w-[28rem] -translate-y-1/2 rounded-full bg-[#d2d0c0] sm:right-12 sm:h-[36rem] sm:w-[36rem]"
        />
        <div
          aria-hidden="true"
          className="absolute right-8 top-1/2 h-[20rem] w-[14rem] -translate-y-1/2 rotate-12 rounded-[48%] border border-[#a5a58e]/70 sm:right-36 sm:h-[28rem] sm:w-[20rem]"
        />
        <div className="relative z-10 max-w-2xl">
          <p className="mb-7 text-xs font-medium uppercase tracking-[0.24em] text-[#65704f]">
            Made for the way you move
          </p>
          <h1
            className="max-w-xl font-serif text-5xl leading-[1.08] tracking-tight text-[#29291f] sm:text-7xl"
            id="hero-title"
          >
            Elegance, in every layer.
          </h1>
          <p className="mt-7 max-w-md text-base leading-7 text-stone-700 sm:text-lg">
            Modest silhouettes, considered details, and breathable fabrics —
            thoughtfully made for everyday life.
          </p>
          <a
            className="mt-9 inline-flex items-center gap-4 border-b border-[#65704f] pb-2 text-sm font-medium text-[#3d4632] transition-colors hover:text-[#8b604b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]"
            href="#our-approach"
          >
            Discover our approach <span aria-hidden="true">↘</span>
          </a>
        </div>
        <p className="absolute bottom-7 right-7 text-[10px] uppercase tracking-[0.2em] text-stone-600 sm:bottom-10 sm:right-12">
          Designed with care in Bangladesh
        </p>
      </section>

      <section
        aria-labelledby="categories-title"
        className="mx-auto max-w-7xl px-6 py-20 sm:px-10 md:py-28"
      >
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#65704f]">
              Find your kind of comfort
            </p>
            <h2
              className="mt-3 font-serif text-3xl sm:text-4xl"
              id="categories-title"
            >
              Shop by collection
            </h2>
          </div>
          <Link
            className="border-b border-[#65704f] pb-1 text-sm text-[#3d4632] hover:text-[#8b604b]"
            href="/shop"
          >
            View all pieces <span aria-hidden="true">↗</span>
          </Link>
        </div>
        {categoriesResult.status === 'rejected' ? (
          <p className="mt-8 rounded-lg bg-white/70 p-5 text-sm text-stone-600">
            Collections could not load right now. Please try again in a moment.
          </p>
        ) : categories.length > 0 ? (
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category, index) => (
              <Link
                className="group relative flex min-h-56 items-end overflow-hidden bg-[#e6e2d8] p-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]"
                href={`/shop?category=${encodeURIComponent(category.slug)}`}
                key={category.id}
              >
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 transition-transform duration-500 group-hover:scale-105 ${
                    index % 3 === 0
                      ? 'bg-[radial-gradient(ellipse_at_68%_30%,#c9cbb9_0%,#e6e2d8_70%)]'
                      : index % 3 === 1
                        ? 'bg-[radial-gradient(ellipse_at_30%_38%,#d1bbaa_0%,#e6e2d8_70%)]'
                        : 'bg-[radial-gradient(ellipse_at_70%_36%,#cfcab8_0%,#e6e2d8_70%)]'
                  }`}
                />
                <div className="relative flex w-full items-end justify-between">
                  <div>
                    <h3 className="font-serif text-2xl">{category.name}</h3>
                    <p className="mt-2 text-xs text-stone-600">
                      {category.productCount} pieces
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="rounded-full border border-stone-500/60 px-3 py-1 text-sm transition-colors group-hover:bg-[#65704f] group-hover:text-white"
                  >
                    ↗
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-stone-600">
            Our first collections are being prepared.
          </p>
        )}
      </section>

      <section
        aria-labelledby="featured-title"
        className="bg-[#ebe8df] px-6 py-20 sm:px-10 md:py-28"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#65704f]">
                Thoughtfully made
              </p>
              <h2
                className="mt-3 font-serif text-3xl sm:text-4xl"
                id="featured-title"
              >
                The latest pieces
              </h2>
            </div>
            <Link
              className="border-b border-[#65704f] pb-1 text-sm text-[#3d4632] hover:text-[#8b604b]"
              href="/shop"
            >
              Explore the shop <span aria-hidden="true">↗</span>
            </Link>
          </div>
          {productsResult.status === 'rejected' ? (
            <p className="mt-8 rounded-lg bg-white/70 p-5 text-sm text-stone-600">
              The product catalog could not load right now. Please try again in
              a moment.
            </p>
          ) : products.length > 0 ? (
            <div className="mt-9 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <p className="mt-8 rounded-lg bg-white/70 p-5 text-sm text-stone-600">
              New pieces are being prepared. Check back soon.
            </p>
          )}
        </div>
      </section>

      <section
        className="mx-auto grid max-w-7xl gap-10 px-6 py-20 sm:px-10 md:grid-cols-[1fr_2fr] md:gap-20 md:py-28"
        id="our-approach"
      >
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#65704f]">
          A little more considered
        </p>
        <div>
          <h2 className="max-w-2xl font-serif text-3xl leading-tight sm:text-4xl">
            Comfort in the fabric. Confidence in the fit.
          </h2>
          <p className="mt-5 max-w-xl leading-7 text-stone-600">
            From easy co-ord sets to custom kurtis and special three-piece
            collections, Nivara is being built around pieces that feel like you.
          </p>
        </div>
      </section>

      <footer className="flex flex-col gap-3 border-t border-stone-300 px-6 py-7 text-xs uppercase tracking-[0.16em] text-stone-600 sm:flex-row sm:items-center sm:justify-between sm:px-10">
        <span>Nivara</span>
        <span>Thoughtful modestwear, made in Bangladesh</span>
      </footer>
    </main>
  );
}
