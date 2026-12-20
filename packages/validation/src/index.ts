import { z } from 'zod';

const commonEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
});

export const paymentGatewayEnvSchema = z.object({
  WEB_APP_URL: z.string().url().default('http://localhost:3000'),
  API_PUBLIC_URL: z.string().url().optional(),
  SSLCOMMERZ_STORE_ID: z.string().trim().min(1).optional(),
  SSLCOMMERZ_STORE_PASSWORD: z.string().trim().min(1).optional(),
  SSLCOMMERZ_MODE: z.enum(['sandbox', 'live']).default('sandbox'),
  BKASH_APP_KEY: z.string().trim().min(1).optional(),
  BKASH_APP_SECRET: z.string().trim().min(1).optional(),
  BKASH_USERNAME: z.string().trim().min(1).optional(),
  BKASH_PASSWORD: z.string().trim().min(1).optional(),
  BKASH_API_BASE_URL: z
    .string()
    .url()
    .default('https://tokenized.sandbox.bka.sh/v2/tokenized-checkout'),
});

export const apiEnvSchema = commonEnvSchema
  .extend({
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGIN: z.string().url().default('http://localhost:3000'),
    MONGODB_URI: z
      .string()
      .url()
      .refine((value) => /^mongodb(?:\+srv)?:\/\//i.test(value), {
        message: 'MONGODB_URI must use mongodb:// or mongodb+srv://',
      }),
    FIREBASE_PROJECT_ID: z.string().min(1),
  })
  .merge(paymentGatewayEnvSchema);

export const workerEnvSchema = commonEnvSchema.extend({
  PORT: z.coerce.number().int().positive().default(8081),
});

export const webEnvSchema = z.object({
  API_BASE_URL: z.string().url().default('http://localhost:4000/api/v1'),
});

export const firebaseWebEnvSchema = z.object({
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1),
  NEXT_PUBLIC_API_BASE_URL: z
    .string()
    .url()
    .default('http://localhost:4000/api/v1'),
});

export function normalizeBangladeshPhone(value: string): string | null {
  const compact = value.trim().replace(/[\s().-]/g, '');
  const national = compact.startsWith('+880')
    ? `0${compact.slice(4)}`
    : compact.startsWith('880')
      ? `0${compact.slice(3)}`
      : compact;

  if (!/^01[3-9]\d{8}$/.test(national)) {
    return null;
  }

  return `+880${national.slice(1)}`;
}

export const bangladeshPhoneSchema = z.string().transform((value, context) => {
  const normalized = normalizeBangladeshPhone(value);
  if (!normalized) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Enter a valid Bangladesh mobile number',
    });
    return z.NEVER;
  }

  return normalized;
});

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120).optional(),
    phone: bangladeshPhoneSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one profile field to update',
  });

const addressFieldsSchema = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    recipientName: z.string().trim().min(1).max(120),
    phone: bangladeshPhoneSchema,
    division: z.string().trim().min(1).max(80),
    district: z.string().trim().min(1).max(80),
    upazilaThana: z.string().trim().min(1).max(80),
    area: z.string().trim().min(1).max(120),
    addressLine: z.string().trim().min(1).max(240),
    postalCode: z.string().trim().max(20).nullable().optional(),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const createAddressSchema = addressFieldsSchema;
export const updateAddressSchema = addressFieldsSchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one address field to update',
  });

export const mongoObjectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/);
export const addressIdSchema = mongoObjectIdSchema;

const deliveryFeePoishaSchema = z
  .string()
  .regex(/^\d{1,15}$/, 'Delivery fee must be an integer number of poisha')
  .refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n, {
    message: 'Delivery fee exceeds the supported BDT range',
  });

export const deliverySettingsSchema = z
  .object({
    insideDhakaDeliveryFeePoisha: deliveryFeePoishaSchema,
    outsideDhakaDeliveryFeePoisha: deliveryFeePoishaSchema,
  })
  .strict();

export const checkoutOrderItemInputSchema = z
  .object({
    productId: mongoObjectIdSchema,
    variantId: mongoObjectIdSchema,
    quantity: z.number().int().min(1).max(20),
    expectedPricePoisha: z
      .string()
      .regex(/^\d{1,19}$/)
      .refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  })
  .strict();

export const checkoutOrderInputSchema = z
  .object({
    addressId: addressIdSchema,
    customerEmail: z.string().trim().email().max(254),
    paymentMethod: z.enum(['CASH_ON_DELIVERY', 'SSLCOMMERZ', 'BKASH']),
    items: z.array(checkoutOrderItemInputSchema).min(1).max(50),
  })
  .strict()
  .refine(
    ({ items }) =>
      new Set(items.map(({ productId, variantId }) => `${productId}:${variantId}`))
        .size === items.length,
    { message: 'Each product option can appear only once', path: ['items'] },
  );

export const checkoutOrderItemSchema = z
  .object({
    productId: mongoObjectIdSchema,
    productSlug: z.string(),
    productName: z.string(),
    categoryName: z.string(),
    variantId: mongoObjectIdSchema,
    variantName: z.string(),
    size: z.string().nullable(),
    color: z.string().nullable(),
    quantity: z.number().int().positive(),
    unitPricePoisha: z.string().regex(/^\d+$/),
    imageUrl: z.string().url().nullable(),
    imageAlt: z.string(),
  })
  .strict();

export const checkoutShippingAddressSchema = z
  .object({
    recipientName: z.string(),
    phone: z.string(),
    division: z.string(),
    district: z.string(),
    upazilaThana: z.string(),
    area: z.string(),
    addressLine: z.string(),
    postalCode: z.string().nullable(),
  })
  .strict();

export const customerOrderSchema = z
  .object({
    orderNumber: z.string(),
    status: z.enum(['AWAITING_PAYMENT', 'CONFIRMED', 'CANCELLED']),
    paymentMethod: z.enum(['CASH_ON_DELIVERY', 'SSLCOMMERZ', 'BKASH']),
    paymentStatus: z.enum(['PENDING', 'PAID', 'FAILED']),
    subtotalPoisha: z.string().regex(/^\d+$/),
    deliveryFeePoisha: z.string().regex(/^\d+$/),
    totalPoisha: z.string().regex(/^\d+$/),
    deliveryArea: z.enum(['INSIDE_DHAKA', 'OUTSIDE_DHAKA']),
    items: z.array(checkoutOrderItemSchema),
    shippingAddress: checkoutShippingAddressSchema,
    createdAt: z.string().datetime(),
  })
  .strict();

export const checkoutOrderResponseSchema = z
  .object({
    order: customerOrderSchema,
    redirectUrl: z.string().url().nullable(),
  })
  .strict();

export const checkoutConfigurationSchema = z
  .object({
    deliveryFees: deliverySettingsSchema,
    paymentMethods: z.array(
      z
        .object({
          id: z.enum(['CASH_ON_DELIVERY', 'SSLCOMMERZ', 'BKASH']),
          label: z.string(),
          available: z.boolean(),
        })
        .strict(),
    ),
  })
  .strict();

export const customerAddressSchema = z
  .object({
    id: addressIdSchema,
    label: z.string().nullable(),
    recipientName: z.string(),
    phone: z.string(),
    division: z.string(),
    district: z.string(),
    upazilaThana: z.string(),
    area: z.string(),
    addressLine: z.string(),
    postalCode: z.string().nullable(),
    isDefault: z.boolean(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export const customerProfileSchema = z
  .object({
    id: mongoObjectIdSchema,
    email: z.string().email().nullable(),
    phone: z.string().nullable(),
    displayName: z.string().nullable(),
    emailVerified: z.boolean(),
    roles: z.array(z.enum(['CUSTOMER', 'OWNER', 'MANAGER', 'OPERATOR'])),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const MAX_POISHA = 9_223_372_036_854_775_807n;

const poishaSchema = z
  .string()
  .regex(/^\d{1,19}$/, 'Amount must be an integer number of poisha')
  .refine((value) => BigInt(value) > 0n, {
    message: 'Amount must be greater than zero',
  })
  .refine((value) => BigInt(value) <= MAX_POISHA, {
    message: 'Amount exceeds the supported BDT range',
  })
  .transform((value) => BigInt(value));

const variantAttributesSchema = z.record(
  z.string(),
  z.union([z.string(), z.number().finite(), z.boolean()]),
);

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    slug: slugSchema.max(160),
    description: z.string().trim().max(500).nullable().optional(),
    parentId: mongoObjectIdSchema.nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateCategorySchema = createCategorySchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one category field to update',
  });

export const createProductVariantSchema = z
  .object({
    sku: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(120),
    size: z.string().trim().max(40).nullable().optional(),
    color: z.string().trim().max(60).nullable().optional(),
    attributes: variantAttributesSchema.default({}),
    pricePoisha: poishaSchema,
    compareAtPricePoisha: poishaSchema.nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const createProductImageSchema = z
  .object({
    imageUrl: z
      .string()
      .url()
      .max(2048)
      .refine(
        (value) => {
          const url = new URL(value);
          return (
            url.protocol === 'https:' &&
            url.hostname === 'storage.googleapis.com'
          );
        },
        {
          message: 'Product images must use a public Google Cloud Storage URL',
        },
      ),
    altText: z.string().trim().min(1).max(240),
    sortOrder: z.number().int().min(0).default(0),
    isPrimary: z.boolean().default(false),
  })
  .strict();

export const updateProductVariantSchema = createProductVariantSchema
  .omit({ pricePoisha: true })
  .extend({
    pricePoisha: poishaSchema,
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one variant field to update',
  });

export const createProductSchema = z
  .object({
    categoryId: mongoObjectIdSchema,
    name: z.string().trim().min(1).max(160),
    slug: slugSchema,
    description: z.string().trim().min(1),
    fabric: z.string().trim().max(160).nullable().optional(),
    careInstructions: z.string().trim().max(1000).nullable().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
    allowReadyStock: z.boolean().default(true),
    allowMadeToOrder: z.boolean().default(false),
    variants: z.array(createProductVariantSchema).min(1),
    images: z.array(createProductImageSchema).default([]),
  })
  .strict()
  .refine((value) => value.allowReadyStock || value.allowMadeToOrder, {
    message: 'Enable at least one fulfillment method',
  })
  .refine(
    (value) => value.images.filter((image) => image.isPrimary).length <= 1,
    { message: 'A product can have only one primary image' },
  );

export const updateProductSchema = z
  .object({
    categoryId: mongoObjectIdSchema,
    name: z.string().trim().min(1).max(160),
    slug: slugSchema,
    description: z.string().trim().min(1),
    fabric: z.string().trim().max(160).nullable(),
    careInstructions: z.string().trim().max(1000).nullable(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
    allowReadyStock: z.boolean(),
    allowMadeToOrder: z.boolean(),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one product field to update',
  })
  .refine(
    (value) =>
      value.allowReadyStock === undefined ||
      value.allowMadeToOrder === undefined ||
      value.allowReadyStock ||
      value.allowMadeToOrder,
    { message: 'Enable at least one fulfillment method' },
  );

const collectionFieldsSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    slug: slugSchema.max(160),
    description: z.string().trim().max(500).nullable().optional(),
    isPublished: z.boolean().default(false),
    productIds: z.array(mongoObjectIdSchema).default([]),
  })
  .strict();

export const createCollectionSchema = collectionFieldsSchema.refine(
  (value) => new Set(value.productIds).size === value.productIds.length,
  { message: 'Product IDs must be unique' },
);

export const updateCollectionSchema = collectionFieldsSchema
  .omit({ productIds: true })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one collection field to update',
  });

export const productListQuerySchema = z
  .object({
    category: z.string().trim().min(1).optional(),
    collection: z.string().trim().min(1).optional(),
    search: z.string().trim().max(120).optional(),
    size: z.string().trim().max(40).optional(),
    color: z.string().trim().max(60).optional(),
    minPrice: z
      .string()
      .regex(/^\d{1,19}$/)
      .refine((value) => BigInt(value) <= MAX_POISHA)
      .transform((value) => BigInt(value))
      .optional(),
    maxPrice: z
      .string()
      .regex(/^\d{1,19}$/)
      .refine((value) => BigInt(value) <= MAX_POISHA)
      .transform((value) => BigInt(value))
      .optional(),
    sort: z
      .enum(['newest', 'name_asc', 'price_asc', 'price_desc'])
      .default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    { message: 'minPrice must not be greater than maxPrice' },
  );

export const publicProductVariantSchema = z.object({
  id: mongoObjectIdSchema,
  name: z.string(),
  size: z.string().nullable(),
  color: z.string().nullable(),
  attributes: variantAttributesSchema,
  pricePoisha: z.string().regex(/^\d+$/),
  compareAtPricePoisha: z.string().regex(/^\d+$/).nullable(),
});

export const publicProductSchema = z.object({
  id: mongoObjectIdSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  fabric: z.string().nullable(),
  careInstructions: z.string().nullable(),
  allowReadyStock: z.boolean(),
  allowMadeToOrder: z.boolean(),
  minPricePoisha: z.string().regex(/^\d+$/),
  category: z.object({ name: z.string(), slug: z.string() }),
  images: z.array(
    z.object({
      imageUrl: z.string().url(),
      altText: z.string(),
      isPrimary: z.boolean(),
    }),
  ),
  variants: z.array(publicProductVariantSchema),
});

export const publicCategorySchema = z.object({
  id: mongoObjectIdSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  parentId: mongoObjectIdSchema.nullable(),
  productCount: z.number().int().nonnegative(),
});

export const publicCollectionSchema = z.object({
  id: mongoObjectIdSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  productCount: z.number().int().nonnegative(),
});

export const publicCatalogListSchema = z.object({
  success: z.literal(true),
  data: z.array(publicProductSchema),
  meta: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    requestId: z.string().uuid(),
  }),
});

export const publicCategoriesResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(publicCategorySchema),
  meta: z.object({ requestId: z.string().uuid() }),
});

export const publicCollectionsResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(publicCollectionSchema),
  meta: z.object({ requestId: z.string().uuid() }),
});

export const publicProductResponseSchema = z.object({
  success: z.literal(true),
  data: publicProductSchema,
  meta: z.object({ requestId: z.string().uuid() }),
});

export const adminProductSummarySchema = z.object({
  id: mongoObjectIdSchema,
  name: z.string(),
  slug: z.string(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  minPricePoisha: z.string().regex(/^\d+$/),
  category: z.object({ id: mongoObjectIdSchema, name: z.string() }),
  variants: z.array(
    z.object({
      id: mongoObjectIdSchema,
      sku: z.string(),
      name: z.string(),
      size: z.string().nullable(),
      color: z.string().nullable(),
      pricePoisha: z.string().regex(/^\d+$/),
      isActive: z.boolean(),
    }),
  ),
});

export const adminProductsResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(adminProductSummarySchema),
  meta: z.object({ requestId: z.string().uuid() }),
});

export const adminCategoriesResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(
    z.object({
      id: mongoObjectIdSchema,
      name: z.string(),
      slug: z.string(),
      isActive: z.boolean(),
    }),
  ),
  meta: z.object({ requestId: z.string().uuid() }),
});

export const apiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z
      .array(z.object({ field: z.string(), message: z.string() }))
      .optional(),
  }),
  meta: z.object({ requestId: z.string().uuid() }),
});

export type AdminProductSummary = z.infer<typeof adminProductSummarySchema>;
export type AdminCategorySummary = z.infer<
  typeof adminCategoriesResponseSchema
>['data'][number];

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateProductVariantInput = z.infer<
  typeof createProductVariantSchema
>;
export type UpdateProductVariantInput = z.infer<
  typeof updateProductVariantSchema
>;
export type CreateProductImageInput = z.infer<typeof createProductImageSchema>;
export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type PublicProduct = z.infer<typeof publicProductSchema>;
export type PublicCategory = z.infer<typeof publicCategorySchema>;
export type PublicCollection = z.infer<typeof publicCollectionSchema>;

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
export type DeliverySettings = z.infer<typeof deliverySettingsSchema>;
export type PaymentGatewayEnvironment = z.infer<
  typeof paymentGatewayEnvSchema
>;
export type CheckoutOrderInput = z.infer<typeof checkoutOrderInputSchema>;
export type CheckoutOrderItem = z.infer<typeof checkoutOrderItemSchema>;
export type CheckoutShippingAddress = z.infer<
  typeof checkoutShippingAddressSchema
>;
export type CustomerOrder = z.infer<typeof customerOrderSchema>;
export type CheckoutOrderResponse = z.infer<
  typeof checkoutOrderResponseSchema
>;
export type CheckoutConfiguration = z.infer<
  typeof checkoutConfigurationSchema
>;
export type CustomerAddress = z.infer<typeof customerAddressSchema>;
export type CustomerProfile = z.infer<typeof customerProfileSchema>;

export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined> = process.env,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map(
        (issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`,
      )
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}
