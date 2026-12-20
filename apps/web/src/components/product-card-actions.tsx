'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { PublicProduct } from '@nivara/validation';
import { useCart } from '@/components/cart-provider';

export function ProductCardActions({ product }: { product: PublicProduct }) {
  const router = useRouter();
  const { addItem, isReady } = useCart();
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id ?? '',
  );
  const [feedback, setFeedback] = useState('');
  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ??
    product.variants[0];
  const image = product.images[0];
  const optionNames = product.variants.map(
    (variant) => variant.size || variant.name,
  );
  const hasDuplicateOptionNames =
    new Set(optionNames).size < optionNames.length;
  const hasSizes = product.variants.every((variant) => Boolean(variant.size));

  function addSelectedVariant() {
    if (!selectedVariant) return;
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      categoryName: product.category.name,
      variantId: selectedVariant.id,
      variantName: selectedVariant.name,
      size: selectedVariant.size,
      color: selectedVariant.color,
      pricePoisha: selectedVariant.pricePoisha,
      imageUrl: image?.imageUrl ?? null,
      imageAlt: image?.altText ?? `${product.name} product image`,
    });
  }

  function handleAddToCart() {
    if (!selectedVariant) return;
    addSelectedVariant();
    setFeedback(`${product.name} added to your cart.`);
  }

  function handleBuyNow() {
    if (!selectedVariant) return;
    addSelectedVariant();
    router.push('/cart');
  }

  return (
    <div className="mt-auto space-y-2 px-1 pb-2">
      {product.variants.length > 1 && (
        <div>
          <p
            className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-stone-500"
            id={`variant-label-${product.id}`}
          >
            {hasSizes ? 'Choose size' : 'Choose option'}
          </p>
          <div
            aria-labelledby={`variant-label-${product.id}`}
            className={`grid ${
              hasDuplicateOptionNames ? 'grid-cols-2' : 'grid-cols-4'
            } gap-1.5`}
            role="group"
          >
            {product.variants.map((variant, index) => {
              const isSelected = variant.id === selectedVariant?.id;
              const optionName = optionNames[index] ?? variant.name;
              const label = hasDuplicateOptionNames
                ? [optionName, variant.color, variant.name]
                    .filter(Boolean)
                    .filter(
                      (value, position, values) =>
                        values.indexOf(value) === position,
                    )
                    .join(' · ')
                : optionName;
              const accessibleLabel = [
                hasSizes ? 'Size' : 'Option',
                optionName,
                variant.color,
                ...(variant.size ? [] : [variant.name]),
              ]
                .filter(Boolean)
                .filter(
                  (value, position, values) =>
                    values.indexOf(value) === position,
                )
                .join(', ');

              return (
                <button
                  aria-label={accessibleLabel}
                  aria-pressed={isSelected}
                  className={`h-8 min-w-0 rounded border px-1 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#65704f] disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#65704f] bg-[#65704f] text-white'
                      : 'border-stone-300 bg-white text-stone-700 hover:border-[#65704f]'
                  }`}
                  disabled={!isReady}
                  key={variant.id}
                  onClick={() => setSelectedVariantId(variant.id)}
                  title={label}
                  type="button"
                >
                  <span className="block truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          className="min-h-10 w-full whitespace-nowrap bg-[#65704f] px-1 text-[10px] font-medium tracking-[-0.01em] text-white transition-colors hover:bg-[#515c3e] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f] sm:px-2 sm:text-xs"
          disabled={!isReady || !selectedVariant}
          onClick={handleBuyNow}
          type="button"
        >
          Buy now
        </button>
        <button
          className="min-h-10 w-full whitespace-nowrap border border-[#65704f] px-1 text-[10px] font-medium tracking-[-0.01em] text-[#3d4632] transition-colors hover:bg-[#65704f] hover:text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f] sm:px-2 sm:text-xs"
          disabled={!isReady || !selectedVariant}
          onClick={handleAddToCart}
          type="button"
        >
          Add to cart
        </button>
      </div>
      <p
        aria-live="polite"
        className="h-4 truncate text-xs text-[#3d4632]"
      >
        {feedback}
      </p>
    </div>
  );
}
