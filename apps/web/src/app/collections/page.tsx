import Link from 'next/link';
import { getPublicCollections } from '@/lib/catalog-api';

export const dynamic = 'force-dynamic';

export default async function CollectionsPage() {
  const result = await getPublicCollections().then(
    (collections) => ({ collections, error: false }),
    () => ({ collections: [], error: true }),
  );

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
        Made to be lived in
      </p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Collections</h1>
      <p className="mt-4 max-w-xl leading-7 text-stone-600">
        Explore considered pieces for everyday wear and special occasions.
      </p>

      {result.error ? (
        <p className="mt-10 rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
          Collections could not load right now. Please try again in a moment.
        </p>
      ) : result.collections.length > 0 ? (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.collections.map((collection, index) => (
            <Link
              className="group relative flex min-h-72 flex-col justify-end overflow-hidden bg-[#e6e2d8] p-7"
              href={`/shop?collection=${encodeURIComponent(collection.slug)}`}
              key={collection.id}
            >
              <div
                aria-hidden="true"
                className={`absolute inset-0 transition-transform duration-500 group-hover:scale-105 ${
                  index % 2 === 0
                    ? 'bg-[radial-gradient(ellipse_at_68%_30%,#c9cbb9_0%,#e6e2d8_70%)]'
                    : 'bg-[radial-gradient(ellipse_at_30%_38%,#d1bbaa_0%,#e6e2d8_70%)]'
                }`}
              />
              <div className="relative">
                <h2 className="font-serif text-3xl">{collection.name}</h2>
                {collection.description && (
                  <p className="mt-2 max-w-sm text-sm text-stone-700">
                    {collection.description}
                  </p>
                )}
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-stone-600">
                  {collection.productCount}{' '}
                  {collection.productCount === 1 ? 'piece' : 'pieces'}
                  <span aria-hidden="true" className="ml-3">
                    ↗
                  </span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-10 rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
          New collections are being prepared.
        </p>
      )}
    </main>
  );
}
