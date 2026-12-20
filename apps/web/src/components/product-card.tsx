import Image from 'next/image';
import Link from 'next/link';
import type { PublicProduct } from '@nivara/validation';
import { ProductCardActions } from '@/components/product-card-actions';
import { formatPoisha } from '@/lib/money';

export function ProductCard({ product }: { product: PublicProduct }) {
  const image = product.images[0];

  return (
    <article className="flex h-full flex-col">
      <Link
        className="group flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65704f]"
        href={`/products/${product.slug}`}
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-[#e6e2d8]">
          {image ? (
            <Image
              alt={image.altText}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              fill
              sizes="(max-width: 640px) 80vw, (max-width: 1024px) 40vw, 25vw"
              src={image.imageUrl}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_55%_45%,#d1d1bf_0%,#e6e2d8_68%)] text-xs uppercase tracking-[0.25em] text-[#65704f]"
            >
              Nivara
            </div>
          )}
          {product.allowMadeToOrder && (
            <span className="absolute left-3 top-3 bg-[#f5f2eb]/90 px-3 py-1 text-[10px] uppercase tracking-[0.14em]">
              Made to order
            </span>
          )}
        </div>
        <div className="flex flex-1 items-start justify-between gap-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="h-4 truncate text-xs uppercase tracking-[0.12em] text-stone-500">
              {product.category.name}
            </p>
            <h3 className="mt-1 min-h-12 line-clamp-2 leading-6 font-medium">
              {product.name}
            </h3>
          </div>
          <p className="shrink-0 text-sm">
            {formatPoisha(product.minPricePoisha)}
          </p>
        </div>
      </Link>
      <ProductCardActions product={product} />
    </article>
  );
}
