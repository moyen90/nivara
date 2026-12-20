import Image from 'next/image';
import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import { getPublicCategories, getPublicProducts } from '@/lib/catalog-api';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [categoriesResult, productsResult] = await Promise.allSettled([
    getPublicCategories(),
    getPublicProducts({ limit: 8, sort: 'newest' }),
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
        aria-label="The Nivara difference"
        className="mx-auto grid max-w-7xl gap-5 px-6 py-8 sm:grid-cols-3 sm:px-10 sm:py-10"
      >
        {[
          {
            title: 'Thoughtful by design',
            detail: 'Considered details for everyday wear.',
          },
          {
            title: 'Made in Bangladesh',
            detail: 'A local label, made with care.',
          },
          {
            title: 'Made for your rhythm',
            detail: 'Easy silhouettes for the days you live.',
          },
        ].map((item, index) => (
          <div
            className="flex items-start gap-4 border-b border-stone-300 pb-5 sm:border-b-0 sm:pb-0"
            key={item.title}
          >
            <span className="font-serif text-lg text-[#8b604b]">
              0{index + 1}
            </span>
            <div>
              <h2 className="text-sm font-medium">{item.title}</h2>
              <p className="mt-1 text-xs leading-5 text-stone-600">
                {item.detail}
              </p>
            </div>
          </div>
        ))}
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
        className="mb-10 bg-[#ebe8df] px-6 py-20 sm:mb-0 sm:px-10 md:py-28"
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
        aria-labelledby="everyday-title"
        className="mx-4 overflow-hidden bg-[#e6e2d8] sm:mx-8 lg:mx-auto lg:max-w-7xl"
      >
        <div className="grid md:grid-cols-2">
          <div className="flex flex-col items-start justify-center px-7 py-12 sm:px-12 sm:py-16 lg:px-20">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#65704f]">
              A little more considered
            </p>
            <h2
              className="mt-4 max-w-md font-serif text-3xl leading-tight sm:text-4xl"
              id="everyday-title"
            >
              Pieces to feel like yourself in.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-stone-600">
              From easy co-ord sets to custom kurtis and occasion-ready
              collections, discover modestwear made for your everyday.
            </p>
            <Link
              className="mt-7 inline-flex items-center gap-3 border-b border-[#65704f] pb-2 text-sm font-medium text-[#3d4632] transition-colors hover:text-[#8b604b]"
              href="/shop"
            >
              Find your next favorite <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="relative min-h-72 bg-[radial-gradient(ellipse_at_55%_42%,#c9cbb9_0%,#d9d7c9_48%,#e6e2d8_78%)] sm:min-h-96">
            {products[0]?.images[0] ? (
              <Image
                alt={products[0].images[0].altText}
                className="object-cover"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                src={products[0].images[0].imageUrl}
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-8 border border-[#65704f]/30 sm:inset-12"
              />
            )}
          </div>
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

      <section
        aria-labelledby="faq-title"
        className="bg-[#ebe8df] px-6 py-16 sm:px-10 sm:py-20"
      >
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1fr_2fr] md:gap-20">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#65704f]">
              Here to help
            </p>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl" id="faq-title">
              A few good things to know
            </h2>
          </div>
          <div className="divide-y divide-stone-300 border-y border-stone-300">
            {[
              {
                question: 'Where can I find the available sizes and colors?',
                answer:
                  'Open any piece to see its available options, including sizes and colors where provided.',
              },
              {
                question: 'How do I know if a piece is made to order?',
                answer:
                  'Pieces available as made-to-order are marked on their product cards. Product pages show each piece’s fulfillment options.',
              },
              {
                question: 'Where is Nivara made?',
                answer:
                  'Nivara is a Bangladesh-based label creating thoughtful modestwear.',
              },
            ].map((item) => (
              <details className="group py-5" key={item.question}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-sm font-medium marker:content-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]">
                  {item.question}
                  <span
                    aria-hidden="true"
                    className="text-lg text-[#65704f] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-2xl pt-3 pr-8 text-sm leading-6 text-stone-600">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="closer-title"
        className="mx-auto max-w-7xl px-6 py-16 sm:px-10 sm:py-20"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#65704f]">
              The Nivara edit
            </p>
            <h2
              className="mt-3 font-serif text-3xl sm:text-4xl"
              id="closer-title"
            >
              A closer look
            </h2>
          </div>
          <Link
            className="border-b border-[#65704f] pb-1 text-sm text-[#3d4632] hover:text-[#8b604b]"
            href="/shop"
          >
            Explore all pieces <span aria-hidden="true">↗</span>
          </Link>
        </div>
        {products.length > 0 ? (
          <div className="grid grid-cols-2 items-stretch gap-3 md:grid-cols-4 sm:gap-5">
            {products.slice(0, 4).map((product) => {
              const image = product.images[0];
              return (
                <Link
                  aria-label={`View ${product.name}`}
                  className="group flex h-full flex-col overflow-hidden bg-[#e6e2d8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]"
                  href={`/products/${product.slug}`}
                  key={product.id}
                >
                  <div className="relative aspect-[4/5]">
                    {image ? (
                      <Image
                        alt={image.altText}
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        fill
                        sizes="(max-width: 640px) 50vw, 25vw"
                        src={image.imageUrl}
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_55%_45%,#d1d1bf_0%,#e6e2d8_68%)] text-xs uppercase tracking-[0.2em] text-[#65704f]"
                      >
                        Nivara
                      </div>
                    )}
                  </div>
                  <p className="flex h-14 items-center justify-center px-2 text-center text-xs leading-4 text-stone-600">
                    <span className="line-clamp-2">{product.name}</span>
                  </p>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="bg-[#ebe8df] p-5 text-sm text-stone-600">
            New pieces are being prepared. Check back soon.
          </p>
        )}
      </section>

    </main>
  );
}
