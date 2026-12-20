'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { PublicCategory } from '@nivara/validation';
import { ProductCard } from '@/components/product-card';
import { Skeleton, SkeletonStatus } from '@/components/skeleton';
import {
  getPublicProducts,
  type ProductFilters,
} from '@/lib/catalog-api';

type ProductList = Awaited<ReturnType<typeof getPublicProducts>>;

const catalogUnavailableMessage =
  'The catalog could not be reached. Check the API and database configuration, then reload this page.';
const sortOptions = ['newest', 'name_asc', 'price_asc', 'price_desc'] as const;

function pageHref(filters: ProductFilters, page: number): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  return `/shop?${search.toString()}`;
}

function ProductResultsSkeleton() {
  return (
    <div className="mt-8" aria-hidden="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div className="space-y-3" key={index}>
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShopView({
  categories,
  filters: initialFilters,
  initialError,
  initialProducts,
}: {
  categories: PublicCategory[];
  filters: ProductFilters;
  initialError: string | null;
  initialProducts: ProductList | null;
}) {
  const [searchText, setSearchText] = useState(initialFilters.search ?? '');
  const [selectedCategory, setSelectedCategory] = useState(
    initialFilters.category ?? '',
  );
  const [selectedSort, setSelectedSort] = useState(
    initialFilters.sort ?? 'newest',
  );
  const [filters, setFilters] = useState(initialFilters);
  const [products, setProducts] = useState(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const requestId = useRef(0);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const search = searchText.trim();
    const nextFilters: ProductFilters = {
      ...(selectedCategory ? { category: selectedCategory } : {}),
      ...(filters.collection ? { collection: filters.collection } : {}),
      ...(search ? { search } : {}),
      sort: selectedSort,
      page: 1,
      limit: 12,
    };
    const href = pageHref(nextFilters, 1);
    const currentRequestId = ++requestId.current;

    window.history.replaceState(null, '', href);
    setFilters(nextFilters);
    setError(null);
    setIsLoading(true);

    try {
      const result = await getPublicProducts(nextFilters);
      if (currentRequestId === requestId.current) {
        setProducts(result);
      }
    } catch (requestError) {
      if (currentRequestId === requestId.current) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : catalogUnavailableMessage,
        );
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setIsLoading(false);
      }
    }
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <div className="border-b border-stone-300 pb-8">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          The Nivara edit
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Shop all</h1>
      </div>

      <form
        action="/shop"
        className="mt-7 grid gap-3 sm:grid-cols-[1fr_220px_180px_auto]"
        method="get"
        onSubmit={handleSubmit}
      >
        {filters.collection && (
          <input name="collection" type="hidden" value={filters.collection} />
        )}
        <label className="sr-only" htmlFor="shop-search">
          Search products
        </label>
        <input
          className="min-h-11 border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          id="shop-search"
          name="search"
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search pieces"
          value={searchText}
        />
        <label className="sr-only" htmlFor="shop-category">
          Category
        </label>
        <select
          className="min-h-11 border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          id="shop-category"
          name="category"
          onChange={(event) => setSelectedCategory(event.target.value)}
          value={selectedCategory}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="shop-sort">
          Sort products
        </label>
        <select
          className="min-h-11 border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          id="shop-sort"
          name="sort"
          onChange={(event) =>
            setSelectedSort(
              sortOptions.find((option) => option === event.target.value) ??
                'newest',
            )
          }
          value={selectedSort}
        >
          <option value="newest">Latest</option>
          <option value="name_asc">Name</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
        <button
          className="min-h-11 bg-[#65704f] px-5 text-sm font-medium text-white transition-colors hover:bg-[#515c3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65704f]"
          type="submit"
        >
          Apply
        </button>
      </form>

      <nav
        aria-label="Product categories"
        className="mt-6 flex flex-wrap gap-2"
      >
        <Link
          className={`rounded-full border px-4 py-2 text-xs ${
            !filters.category
              ? 'border-[#65704f] bg-[#65704f] text-white'
              : 'border-stone-300 hover:border-[#65704f]'
          }`}
          href="/shop"
        >
          All
        </Link>
        {categories.map((category) => (
          <Link
            className={`rounded-full border px-4 py-2 text-xs ${
              filters.category === category.slug
                ? 'border-[#65704f] bg-[#65704f] text-white'
                : 'border-stone-300 hover:border-[#65704f]'
            }`}
            href={`/shop?category=${encodeURIComponent(category.slug)}`}
            key={category.id}
          >
            {category.name}
          </Link>
        ))}
      </nav>

      <section
        aria-busy={isLoading}
        aria-label="Product results"
        className="mt-8"
      >
        {isLoading ? (
          <>
            <SkeletonStatus label="Loading products" />
            <ProductResultsSkeleton />
          </>
        ) : error ? (
          <p className="rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
            {error}
          </p>
        ) : products ? (
          <>
            <div className="flex items-center justify-between text-sm text-stone-600">
              <span>
                {products.meta.total}{' '}
                {products.meta.total === 1 ? 'piece' : 'pieces'}
              </span>
              <span>
                Page {products.meta.page} of {products.meta.totalPages}
              </span>
            </div>
            {products.data.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
                {products.data.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
                No pieces match this selection yet.
              </p>
            )}
            {products.meta.totalPages > 1 && (
              <div className="mt-10 flex justify-center gap-3">
                {products.meta.page > 1 && (
                  <Link
                    className="border border-stone-300 px-4 py-2 text-sm hover:border-[#65704f]"
                    href={pageHref(filters, products.meta.page - 1)}
                  >
                    Previous
                  </Link>
                )}
                {products.meta.page < products.meta.totalPages && (
                  <Link
                    className="border border-stone-300 px-4 py-2 text-sm hover:border-[#65704f]"
                    href={pageHref(filters, products.meta.page + 1)}
                  >
                    Next
                  </Link>
                )}
              </div>
            )}
          </>
        ) : null}
      </section>
    </main>
  );
}
