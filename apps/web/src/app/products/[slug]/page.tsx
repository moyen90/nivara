import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CatalogApiError, getPublicProduct } from '@/lib/catalog-api';
import { formatPoisha } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let product;
  try {
    product = await getPublicProduct(slug);
  } catch (error) {
    if (error instanceof CatalogApiError && error.status === 404) {
      notFound();
    }

    return (
      <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-16 sm:px-10">
        <p className="rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
          This product could not load right now. Please try again in a moment.
        </p>
      </main>
    );
  }

  const primaryImage = product.images[0];

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-16">
      <Link
        className="text-sm text-stone-600 underline underline-offset-4 hover:text-[#65704f]"
        href="/shop"
      >
        Back to shop
      </Link>
      <div className="mt-7 grid gap-10 md:grid-cols-2 md:gap-16">
        <div className="relative aspect-[4/5] overflow-hidden bg-[#e6e2d8]">
          {primaryImage ? (
            <Image
              alt={primaryImage.altText}
              className="object-cover"
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              src={primaryImage.imageUrl}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_55%_45%,#d1d1bf_0%,#e6e2d8_68%)] text-xs uppercase tracking-[0.25em] text-[#65704f]"
            >
              NIVARA
            </div>
          )}
        </div>
        <div className="py-2">
          <p className="text-xs uppercase tracking-[0.16em] text-[#65704f]">
            <Link
              href={`/shop?category=${encodeURIComponent(product.category.slug)}`}
            >
              {product.category.name}
            </Link>
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight sm:text-5xl">
            {product.name}
          </h1>
          <p className="mt-5 text-lg">
            From {formatPoisha(product.minPricePoisha)}
          </p>
          <p className="mt-7 leading-7 text-stone-600">{product.description}</p>

          {product.fabric && (
            <div className="mt-8 border-t border-stone-300 pt-5">
              <h2 className="text-xs uppercase tracking-[0.14em] text-stone-500">
                Fabric
              </h2>
              <p className="mt-2 text-sm">{product.fabric}</p>
            </div>
          )}

          <div className="mt-7 border-t border-stone-300 pt-5">
            <h2 className="text-xs uppercase tracking-[0.14em] text-stone-500">
              Available options
            </h2>
            <ul className="mt-3 space-y-3">
              {product.variants.map((variant) => (
                <li
                  className="flex items-center justify-between gap-4 text-sm"
                  key={variant.id}
                >
                  <span>
                    {variant.name}
                    {variant.size ? ` · ${variant.size}` : ''}
                    {variant.color ? ` · ${variant.color}` : ''}
                  </span>
                  <span>{formatPoisha(variant.pricePoisha)}</span>
                </li>
              ))}
            </ul>
          </div>

          {product.careInstructions && (
            <div className="mt-7 border-t border-stone-300 pt-5">
              <h2 className="text-xs uppercase tracking-[0.14em] text-stone-500">
                Care
              </h2>
              <p className="mt-2 text-sm leading-6 text-stone-600">
                {product.careInstructions}
              </p>
            </div>
          )}

          <p className="mt-8 text-xs leading-5 text-stone-500">
            {product.allowReadyStock && product.allowMadeToOrder
              ? 'Ready stock and made-to-order options are available.'
              : product.allowMadeToOrder
                ? 'Made to order.'
                : 'Ready stock.'}
          </p>
        </div>
      </div>
    </main>
  );
}
