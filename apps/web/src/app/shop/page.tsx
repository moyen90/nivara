import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import {
  getPublicCategories,
  getPublicProducts,
  type ProductFilters,
} from '@/lib/catalog-api';

export const dynamic = 'force-dynamic';

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pageHref(filters: ProductFilters, page: number): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  return `/shop?${search.toString()}`;
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const sortParam = firstValue(params.sort);
  const category = firstValue(params.category);
  const collection = firstValue(params.collection);
  const search = firstValue(params.search);
  const filters: ProductFilters = {
    ...(category ? { category } : {}),
    ...(collection ? { collection } : {}),
    ...(search ? { search } : {}),
    sort:
      sortParam === 'name_asc' ||
      sortParam === 'price_asc' ||
      sortParam === 'price_desc'
        ? sortParam
        : 'newest',
    page: Number(firstValue(params.page) ?? 1),
    limit: 12,
  };
  const [productsResult, categoriesResult] = await Promise.allSettled([
    getPublicProducts(filters),
    getPublicCategories(),
  ]);
  const categories =
    categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];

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
      >
        {filters.collection && (
          <input name="collection" type="hidden" value={filters.collection} />
        )}
        <label className="sr-only" htmlFor="shop-search">
          Search products
        </label>
        <input
          className="min-h-11 border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          defaultValue={filters.search}
          id="shop-search"
          name="search"
          placeholder="Search pieces"
        />
        <label className="sr-only" htmlFor="shop-category">
          Category
        </label>
        <select
          className="min-h-11 border border-stone-300 bg-white px-4 text-sm outline-none focus:border-[#65704f]"
          defaultValue={filters.category ?? ''}
          id="shop-category"
          name="category"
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
          defaultValue={filters.sort}
          id="shop-sort"
          name="sort"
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

      {productsResult.status === 'rejected' ? (
        <p className="mt-10 rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
          The catalog could not be reached. Check the API and database
          configuration, then reload this page.
        </p>
      ) : (
        <>
          <div className="mt-8 flex items-center justify-between text-sm text-stone-600">
            <span>
              {productsResult.value.meta.total}{' '}
              {productsResult.value.meta.total === 1 ? 'piece' : 'pieces'}
            </span>
            <span>
              Page {productsResult.value.meta.page} of{' '}
              {productsResult.value.meta.totalPages}
            </span>
          </div>
          {productsResult.value.data.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {productsResult.value.data.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-[#ebe8df] p-6 text-sm text-stone-600">
              No pieces match this selection yet.
            </p>
          )}
          {productsResult.value.meta.totalPages > 1 && (
            <div className="mt-10 flex justify-center gap-3">
              {productsResult.value.meta.page > 1 && (
                <Link
                  className="border border-stone-300 px-4 py-2 text-sm hover:border-[#65704f]"
                  href={pageHref(filters, productsResult.value.meta.page - 1)}
                >
                  Previous
                </Link>
              )}
              {productsResult.value.meta.page <
                productsResult.value.meta.totalPages && (
                <Link
                  className="border border-stone-300 px-4 py-2 text-sm hover:border-[#65704f]"
                  href={pageHref(filters, productsResult.value.meta.page + 1)}
                >
                  Next
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
