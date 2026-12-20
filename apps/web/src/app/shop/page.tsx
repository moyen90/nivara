import { ShopView } from '@/components/shop-view';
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

  const initialProducts =
    productsResult.status === 'fulfilled' ? productsResult.value : null;
  const initialError =
    productsResult.status === 'rejected'
      ? 'The catalog could not be reached. Check the API and database configuration, then reload this page.'
      : null;

  return (
    <ShopView
      categories={categories}
      initialError={initialError}
      initialProducts={initialProducts}
      key={JSON.stringify(filters)}
      filters={filters}
    />
  );
}
