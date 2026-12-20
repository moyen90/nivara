import {
  parseEnv,
  publicCatalogListSchema,
  publicCategoriesResponseSchema,
  publicCollectionsResponseSchema,
  publicProductResponseSchema,
  webEnvSchema,
  type PublicCategory,
  type PublicCollection,
  type PublicProduct,
} from '@nivara/validation';

export class CatalogApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'CatalogApiError';
  }
}

async function fetchCatalogData<T>(
  path: string,
  schema: { parse(value: unknown): T },
): Promise<T> {
  const { API_BASE_URL } = parseEnv(webEnvSchema);
  const apiBaseUrl =
    typeof window === 'undefined'
      ? API_BASE_URL
      : (process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL);
  const response = await fetch(`${apiBaseUrl}${path}`, { cache: 'no-store' });
  const payload: unknown = await response.json();

  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'object' &&
      payload.error !== null &&
      'message' in payload.error &&
      typeof payload.error.message === 'string'
        ? payload.error.message
        : 'The catalog service is unavailable';
    throw new CatalogApiError(message, response.status);
  }

  return schema.parse(payload);
}

export async function getPublicCategories(): Promise<PublicCategory[]> {
  const response = await fetchCatalogData(
    '/categories',
    publicCategoriesResponseSchema,
  );
  return response.data;
}

export async function getPublicCollections(): Promise<PublicCollection[]> {
  const response = await fetchCatalogData(
    '/collections',
    publicCollectionsResponseSchema,
  );
  return response.data;
}

export interface ProductFilters {
  category?: string;
  collection?: string;
  search?: string;
  size?: string;
  color?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: 'newest' | 'name_asc' | 'price_asc' | 'price_desc';
  page?: number;
  limit?: number;
}

export async function getPublicProducts(filters: ProductFilters = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return fetchCatalogData(`/products${suffix}`, publicCatalogListSchema);
}

export async function getPublicProduct(slug: string): Promise<PublicProduct> {
  const response = await fetchCatalogData(
    `/products/${encodeURIComponent(slug)}`,
    publicProductResponseSchema,
  );
  return response.data;
}
