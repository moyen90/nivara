'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  adminCategoriesResponseSchema,
  adminProductsResponseSchema,
  apiErrorResponseSchema,
  deliverySettingsSchema,
  type AdminCategorySummary,
  type AdminProductSummary,
  type DeliverySettings,
} from '@nivara/validation';
import { formatPoisha } from '@/lib/money';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Skeleton, SkeletonStatus } from '@/components/skeleton';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function takaToPoisha(value: string, allowZero = false): string {
  const match = value.trim().match(/^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/);
  if (!match) {
    throw new Error('Enter a price with up to two decimal places.');
  }
  const wholeTaka = BigInt(match[1] ?? '0');
  const paisa = BigInt((match[2] ?? '').padEnd(2, '0'));
  const poisha = wholeTaka * 100n + paisa;
  if (poisha < 0n || (!allowZero && poisha === 0n)) {
    throw new Error(
      allowZero
        ? 'Amount cannot be negative.'
        : 'Price must be greater than zero.',
    );
  }
  return poisha.toString();
}

function poishaToTaka(value: string): string {
  const amount = BigInt(value);
  return `${amount / 100n}.${(amount % 100n).toString().padStart(2, '0')}`;
}

function responseData(value: unknown): unknown {
  return typeof value === 'object' &&
    value !== null &&
    'data' in value
    ? value.data
    : null;
}

async function responseError(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = apiErrorResponseSchema.safeParse(payload);
  return parsed.success
    ? parsed.data.error.message
    : `Request failed (${response.status})`;
}

async function authorizedRequest(
  user: User,
  apiBaseUrl: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  if (init.body) headers.set('content-type', 'application/json');
  headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });
  if (!response.ok) {
    throw new Error(await responseError(response));
  }
  return response;
}

export function AdminConsole() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [categories, setCategories] = useState<AdminCategorySummary[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [productName, setProductName] = useState('');
  const [productSlug, setProductSlug] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sku, setSku] = useState('');
  const [variantName, setVariantName] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [priceTaka, setPriceTaka] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [insideDhakaDeliveryTaka, setInsideDhakaDeliveryTaka] = useState(
    '80.00',
  );
  const [outsideDhakaDeliveryTaka, setOutsideDhakaDeliveryTaka] = useState(
    '120.00',
  );

  const loadCatalog = useCallback(
    async (currentUser: User, baseUrl: string) => {
      setError('');
      setLoadingCatalog(true);
      try {
        const [
          productsResponse,
          categoriesResponse,
          deliverySettingsResponse,
        ] = await Promise.all([
          authorizedRequest(currentUser, baseUrl, '/admin/products'),
          authorizedRequest(currentUser, baseUrl, '/admin/categories'),
          authorizedRequest(currentUser, baseUrl, '/admin/settings/delivery'),
        ]);
        const [
          productsPayload,
          categoriesPayload,
          deliverySettingsPayload,
        ]: [unknown, unknown, unknown] = await Promise.all([
            productsResponse.json(),
            categoriesResponse.json(),
            deliverySettingsResponse.json(),
          ]);
        const parsedProducts =
          adminProductsResponseSchema.safeParse(productsPayload);
        const parsedCategories =
          adminCategoriesResponseSchema.safeParse(categoriesPayload);
        const parsedDeliverySettings = deliverySettingsSchema.safeParse(
          responseData(deliverySettingsPayload),
        );
        if (
          !parsedProducts.success ||
          !parsedCategories.success ||
          !parsedDeliverySettings.success
        ) {
          throw new Error('The admin API returned an unexpected response.');
        }
        setProducts(parsedProducts.data.data);
        setCategories(parsedCategories.data.data);
        const settings: DeliverySettings = parsedDeliverySettings.data;
        setInsideDhakaDeliveryTaka(
          poishaToTaka(settings.insideDhakaDeliveryFeePoisha),
        );
        setOutsideDhakaDeliveryTaka(
          poishaToTaka(settings.outsideDhakaDeliveryFeePoisha),
        );
        const firstCategory = parsedCategories.data.data[0];
        if (firstCategory) {
          setCategoryId((current) => current || firstCategory.id);
        }
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Could not load catalog data.',
        );
      } finally {
        setLoadingCatalog(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    try {
      const { auth, apiBaseUrl: baseUrl } = getFirebaseAuth();
      setApiBaseUrl(baseUrl);
      const unsubscribe = onAuthStateChanged(
        auth,
        (currentUser) => {
          if (!active) return;
          setUser(currentUser);
          setAuthReady(true);
          if (currentUser) {
            void loadCatalog(currentUser, baseUrl);
          } else {
            setProducts([]);
            setCategories([]);
            setLoadingCatalog(false);
          }
        },
        (authError) => {
          if (!active) return;
          setError(authError.message);
          setAuthReady(true);
        },
      );
      return () => {
        active = false;
        unsubscribe();
      };
    } catch (configurationError) {
      setError(
        configurationError instanceof Error
          ? configurationError.message
          : 'Firebase is not configured.',
      );
      setAuthReady(true);
      return () => {
        active = false;
      };
    }
  }, [loadCatalog]);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { auth } = getFirebaseAuth();
      await signInWithEmailAndPassword(auth, email, password);
    } catch (signInError) {
      setError(
        signInError instanceof Error
          ? signInError.message
          : 'Could not sign in.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !apiBaseUrl) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await authorizedRequest(user, apiBaseUrl, '/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: categoryName,
          slug: categorySlug,
        }),
      });
      setCategoryName('');
      setCategorySlug('');
      await loadCatalog(user, apiBaseUrl);
      setNotice('Category created.');
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : 'Could not create category.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !apiBaseUrl || !categoryId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const images = imageUrl
        ? [{ imageUrl, altText: productName, isPrimary: true, sortOrder: 0 }]
        : [];
      await authorizedRequest(user, apiBaseUrl, '/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          categoryId,
          name: productName,
          slug: productSlug,
          description,
          status: 'DRAFT',
          allowReadyStock: true,
          allowMadeToOrder: false,
          variants: [
            {
              sku,
              name: variantName,
              size: size || null,
              color: color || null,
              pricePoisha: takaToPoisha(priceTaka),
              isActive: true,
            },
          ],
          images,
        }),
      });
      setProductName('');
      setProductSlug('');
      setDescription('');
      setSku('');
      setVariantName('');
      setSize('');
      setColor('');
      setPriceTaka('');
      setImageUrl('');
      await loadCatalog(user, apiBaseUrl);
      setNotice('Product saved as a draft.');
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : 'Could not create product.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleProductStatus(product: AdminProductSummary) {
    if (!user || !apiBaseUrl) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await authorizedRequest(
        user,
        apiBaseUrl,
        `/admin/products/${product.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: product.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
          }),
        },
      );
      await loadCatalog(user, apiBaseUrl);
      setNotice(
        product.status === 'PUBLISHED'
          ? 'Product moved to draft.'
          : 'Product published.',
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : 'Could not update product.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDeliverySettings(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!user || !apiBaseUrl) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await authorizedRequest(
        user,
        apiBaseUrl,
        '/admin/settings/delivery',
        {
          method: 'PATCH',
          body: JSON.stringify({
            insideDhakaDeliveryFeePoisha: takaToPoisha(
              insideDhakaDeliveryTaka,
              true,
            ),
            outsideDhakaDeliveryFeePoisha: takaToPoisha(
              outsideDhakaDeliveryTaka,
              true,
            ),
          }),
        },
      );
      const payload: unknown = await response.json();
      const settings = deliverySettingsSchema.safeParse(responseData(payload));
      if (!settings.success) {
        throw new Error('The API returned invalid delivery settings.');
      }
      setInsideDhakaDeliveryTaka(
        poishaToTaka(settings.data.insideDhakaDeliveryFeePoisha),
      );
      setOutsideDhakaDeliveryTaka(
        poishaToTaka(settings.data.outsideDhakaDeliveryFeePoisha),
      );
      setNotice('Delivery fees updated.');
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save delivery fees.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!authReady || (user && loadingCatalog)) {
    return (
      <main
        aria-busy="true"
        className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14"
      >
        <SkeletonStatus label="Loading administration" />
        <div className="border-b border-stone-300 pb-7">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="mt-4 h-10 w-48" />
          <Skeleton className="mt-3 h-4 w-56" />
        </div>
        <div className="mt-8 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="space-y-6">
            {[0, 1, 2].map((section) => (
              <div
                className="space-y-4 rounded-lg border border-stone-300 bg-white p-5"
                key={section}
              >
                <Skeleton className="h-7 w-40" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-10 w-32" />
              </div>
            ))}
          </div>
          <div className="space-y-4">
            <Skeleton className="h-7 w-40" />
            {[0, 1, 2].map((row) => (
              <Skeleton className="h-24 w-full" key={row} />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-lg px-6 py-14 sm:px-10">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          Nivara administration
        </p>
        <h1 className="mt-3 font-serif text-4xl">Sign in</h1>
        <p className="mt-4 leading-6 text-stone-600">
          Sign in with an authorized Firebase account. Catalog changes are
          restricted to owners and managers.
        </p>
        <form className="mt-8 space-y-4" onSubmit={handleSignIn}>
          <label className="block text-sm" htmlFor="admin-email">
            Email
            <input
              autoComplete="email"
              className="mt-2 min-h-11 w-full border border-stone-300 bg-white px-3"
              id="admin-email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="block text-sm" htmlFor="admin-password">
            Password
            <input
              autoComplete="current-password"
              className="mt-2 min-h-11 w-full border border-stone-300 bg-white px-3"
              id="admin-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          {error && (
            <p
              className="rounded bg-red-50 p-3 text-sm text-red-800"
              role="alert"
            >
              {error}
            </p>
          )}
          <button
            className="min-h-11 w-full bg-[#65704f] px-5 text-sm font-medium text-white hover:bg-[#515c3e] disabled:opacity-60"
            disabled={busy}
            type="submit"
          >
            {busy ? (
              <>
                <Skeleton className="mx-auto h-4 w-24 bg-white/40" />
                <span className="sr-only">Signing in</span>
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </form>
      </section>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-stone-300 pb-7">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
            Nivara administration
          </p>
          <h1 className="mt-3 font-serif text-4xl">Catalog</h1>
          <p className="mt-2 text-sm text-stone-600">{user.email}</p>
        </div>
        <button
          className="border border-stone-300 px-4 py-2 text-sm hover:border-[#65704f]"
          onClick={() => {
            void signOut(getFirebaseAuth().auth).catch(
              (signOutError: unknown) =>
                setError(
                  signOutError instanceof Error
                    ? signOutError.message
                    : 'Could not sign out.',
                ),
            );
          }}
          type="button"
        >
          Sign out
        </button>
      </div>

      {error && (
        <p
          className="mt-6 rounded bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="mt-6 rounded bg-green-50 p-4 text-sm text-green-900"
          role="status"
        >
          {notice}
        </p>
      )}

      <section className="mt-9 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-8">
          <form
            className="space-y-4 rounded-lg border border-stone-300 bg-white p-5 sm:p-6"
            onSubmit={handleSaveDeliverySettings}
          >
            <div>
              <h2 className="font-serif text-2xl">Delivery fees</h2>
              <p className="mt-1 text-sm text-stone-600">
                Checkout uses the customer address district to choose the rate.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm" htmlFor="inside-dhaka-fee">
                Inside Dhaka (BDT)
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="inside-dhaka-fee"
                  inputMode="decimal"
                  min="0"
                  onChange={(event) =>
                    setInsideDhakaDeliveryTaka(event.target.value)
                  }
                  required
                  step="0.01"
                  type="number"
                  value={insideDhakaDeliveryTaka}
                />
              </label>
              <label className="block text-sm" htmlFor="outside-dhaka-fee">
                Outside Dhaka (BDT)
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="outside-dhaka-fee"
                  inputMode="decimal"
                  min="0"
                  onChange={(event) =>
                    setOutsideDhakaDeliveryTaka(event.target.value)
                  }
                  required
                  step="0.01"
                  type="number"
                  value={outsideDhakaDeliveryTaka}
                />
              </label>
            </div>
            <button
              className="min-h-10 bg-[#65704f] px-4 text-sm text-white disabled:opacity-60"
              disabled={busy}
              type="submit"
            >
              Save delivery fees
            </button>
          </form>

          <form
            className="space-y-4 rounded-lg border border-stone-300 bg-white p-5 sm:p-6"
            onSubmit={handleCreateCategory}
          >
            <div>
              <h2 className="font-serif text-2xl">Add a category</h2>
              <p className="mt-1 text-sm text-stone-600">
                Categories appear in the storefront navigation.
              </p>
            </div>
            <label className="block text-sm" htmlFor="category-name">
              Name
              <input
                className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                id="category-name"
                onChange={(event) => {
                  setCategoryName(event.target.value);
                  setCategorySlug(slugify(event.target.value));
                }}
                required
                value={categoryName}
              />
            </label>
            <label className="block text-sm" htmlFor="category-slug">
              URL slug
              <input
                className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                id="category-slug"
                onChange={(event) => setCategorySlug(event.target.value)}
                required
                value={categorySlug}
              />
            </label>
            <button
              className="min-h-10 bg-[#65704f] px-4 text-sm text-white disabled:opacity-60"
              disabled={busy}
              type="submit"
            >
              Save category
            </button>
          </form>

          <form
            className="space-y-4 rounded-lg border border-stone-300 bg-white p-5 sm:p-6"
            onSubmit={handleCreateProduct}
          >
            <div>
              <h2 className="font-serif text-2xl">Add a product</h2>
              <p className="mt-1 text-sm text-stone-600">
                New products start as drafts and are not visible in the shop.
              </p>
            </div>
            <label className="block text-sm" htmlFor="product-name">
              Product name
              <input
                className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                id="product-name"
                onChange={(event) => {
                  setProductName(event.target.value);
                  setProductSlug(slugify(event.target.value));
                }}
                required
                value={productName}
              />
            </label>
            <label className="block text-sm" htmlFor="product-slug">
              URL slug
              <input
                className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                id="product-slug"
                onChange={(event) => setProductSlug(event.target.value)}
                required
                value={productSlug}
              />
            </label>
            <label className="block text-sm" htmlFor="product-category">
              Category
              <select
                className="mt-2 min-h-11 w-full border border-stone-300 bg-white px-3"
                id="product-category"
                onChange={(event) => setCategoryId(event.target.value)}
                required
                value={categoryId}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm" htmlFor="product-description">
              Description
              <textarea
                className="mt-2 min-h-24 w-full border border-stone-300 p-3"
                id="product-description"
                onChange={(event) => setDescription(event.target.value)}
                required
                value={description}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm" htmlFor="variant-name">
                Variant name
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="variant-name"
                  onChange={(event) => setVariantName(event.target.value)}
                  placeholder="Default"
                  required
                  value={variantName}
                />
              </label>
              <label className="block text-sm" htmlFor="variant-sku">
                SKU
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="variant-sku"
                  onChange={(event) => setSku(event.target.value)}
                  required
                  value={sku}
                />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-sm" htmlFor="variant-size">
                Size
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="variant-size"
                  onChange={(event) => setSize(event.target.value)}
                  value={size}
                />
              </label>
              <label className="block text-sm" htmlFor="variant-color">
                Color
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="variant-color"
                  onChange={(event) => setColor(event.target.value)}
                  value={color}
                />
              </label>
              <label className="block text-sm" htmlFor="variant-price">
                Price (BDT)
                <input
                  className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                  id="variant-price"
                  inputMode="decimal"
                  onChange={(event) => setPriceTaka(event.target.value)}
                  placeholder="3200.00"
                  required
                  value={priceTaka}
                />
              </label>
            </div>
            <label className="block text-sm" htmlFor="product-image-url">
              Public GCS image URL (optional)
              <input
                className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                id="product-image-url"
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder="https://storage.googleapis.com/..."
                type="url"
                value={imageUrl}
              />
            </label>
            <button
              className="min-h-10 bg-[#65704f] px-4 text-sm text-white disabled:opacity-60"
              disabled={busy || categories.length === 0}
              type="submit"
            >
              Save product draft
            </button>
            {categories.length === 0 && (
              <p className="text-xs text-stone-500">
                Add or seed a category before creating products.
              </p>
            )}
          </form>
        </div>

        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl">Products</h2>
              <p className="mt-1 text-sm text-stone-600">
                {products.length} catalog{' '}
                {products.length === 1 ? 'item' : 'items'}
              </p>
            </div>
            <button
              className="text-sm text-[#3d4632] underline underline-offset-4"
              onClick={() => void loadCatalog(user, apiBaseUrl)}
              type="button"
            >
              Refresh
            </button>
          </div>
          {products.length > 0 ? (
            <ul className="mt-4 divide-y divide-stone-300 border-y border-stone-300">
              {products.map((product) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                  key={product.id}
                >
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="mt-1 text-xs text-stone-500">
                      {product.category.name} · {product.variants.length}{' '}
                      {product.variants.length === 1 ? 'variant' : 'variants'} ·{' '}
                      {formatPoisha(product.minPricePoisha)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs uppercase tracking-[0.1em] text-stone-500">
                      {product.status.toLowerCase()}
                    </span>
                    {product.status !== 'ARCHIVED' && (
                      <button
                        className="border border-stone-300 px-3 py-2 text-xs hover:border-[#65704f] disabled:opacity-60"
                        disabled={busy}
                        onClick={() => void handleProductStatus(product)}
                        type="button"
                      >
                        {product.status === 'PUBLISHED'
                          ? 'Unpublish'
                          : 'Publish'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-lg bg-[#ebe8df] p-5 text-sm text-stone-600">
              No products yet. Create a draft to start building the catalog.
            </p>
          )}
        </section>
      </section>
    </main>
  );
}
