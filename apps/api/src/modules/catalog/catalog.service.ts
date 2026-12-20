import { Prisma, PrismaClient, ProductStatus } from '@nivara/database';
import {
  publicCategorySchema,
  publicCollectionSchema,
  publicProductSchema,
  publicProductVariantSchema,
  type CreateCategoryInput,
  type CreateCollectionInput,
  type CreateProductImageInput,
  type CreateProductInput,
  type CreateProductVariantInput,
  type ProductListQuery,
  type UpdateCategoryInput,
  type UpdateCollectionInput,
  type UpdateProductInput,
  type UpdateProductVariantInput,
} from '@nivara/validation';
import { HttpError } from '../../lib/http-error.js';

const publicProductInclude = {
  category: { select: { name: true, slug: true } },
  images: {
    select: { imageUrl: true, altText: true, isPrimary: true },
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
  },
  variants: {
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      size: true,
      color: true,
      attributes: true,
      pricePoisha: true,
      compareAtPricePoisha: true,
    },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.ProductInclude;

type PublicProductRecord = Prisma.ProductGetPayload<{
  include: typeof publicProductInclude;
}>;

const adminProductInclude = {
  category: { select: { id: true, name: true } },
  images: {
    select: {
      id: true,
      imageUrl: true,
      altText: true,
      sortOrder: true,
      isPrimary: true,
    },
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
  },
  variants: {
    select: {
      id: true,
      sku: true,
      name: true,
      size: true,
      color: true,
      pricePoisha: true,
      compareAtPricePoisha: true,
      isActive: true,
    },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.ProductInclude;

type AdminProductRecord = Prisma.ProductGetPayload<{
  include: typeof adminProductInclude;
}>;

function toPublicProduct(product: PublicProductRecord) {
  return publicProductSchema.parse({
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    fabric: product.fabric,
    careInstructions: product.careInstructions,
    allowReadyStock: product.allowReadyStock,
    allowMadeToOrder: product.allowMadeToOrder,
    minPricePoisha: product.minPricePoisha.toString(),
    category: product.category,
    images: product.images,
    variants: product.variants.map((variant) => ({
      ...variant,
      pricePoisha: variant.pricePoisha.toString(),
      compareAtPricePoisha: variant.compareAtPricePoisha?.toString() ?? null,
    })),
  });
}

function toAdminProduct(product: AdminProductRecord) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    fabric: product.fabric,
    careInstructions: product.careInstructions,
    status: product.status,
    allowReadyStock: product.allowReadyStock,
    allowMadeToOrder: product.allowMadeToOrder,
    minPricePoisha: product.minPricePoisha.toString(),
    category: product.category,
    images: product.images,
    variants: product.variants.map((variant) => ({
      ...variant,
      pricePoisha: variant.pricePoisha.toString(),
      compareAtPricePoisha: variant.compareAtPricePoisha?.toString() ?? null,
    })),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function minimumActivePrice(
  variants: Array<{ pricePoisha: bigint; isActive: boolean }>,
): bigint {
  let minimum: bigint | undefined;
  for (const variant of variants) {
    if (
      variant.isActive &&
      (minimum === undefined || variant.pricePoisha < minimum)
    ) {
      minimum = variant.pricePoisha;
    }
  }
  return minimum ?? 0n;
}

async function refreshProductMinimumPrice(
  transaction: Prisma.TransactionClient,
  productId: string,
): Promise<void> {
  const activeVariants = await transaction.productVariant.findMany({
    where: { productId, isActive: true },
    select: { pricePoisha: true },
  });
  let minimum: bigint | undefined;
  for (const variant of activeVariants) {
    if (minimum === undefined || variant.pricePoisha < minimum) {
      minimum = variant.pricePoisha;
    }
  }
  await transaction.product.update({
    where: { id: productId },
    data: { minPricePoisha: minimum ?? 0n },
  });
}

function toProductVariant(variant: {
  id: string;
  name: string;
  size: string | null;
  color: string | null;
  attributes: Prisma.JsonValue;
  pricePoisha: bigint;
  compareAtPricePoisha: bigint | null;
}) {
  return publicProductVariantSchema.parse({
    ...variant,
    pricePoisha: variant.pricePoisha.toString(),
    compareAtPricePoisha: variant.compareAtPricePoisha?.toString() ?? null,
  });
}

export class CatalogService {
  constructor(private readonly prisma: PrismaClient) {}

  async listPublicCategories() {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        parentId: true,
        products: {
          where: {
            status: ProductStatus.PUBLISHED,
            variants: { some: { isActive: true } },
          },
          select: { id: true },
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return categories.map(({ products, ...category }) =>
      publicCategorySchema.parse({
        ...category,
        productCount: products.length,
      }),
    );
  }

  async listPublicCollections() {
    const collections = await this.prisma.collection.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        products: {
          where: {
            product: {
              status: ProductStatus.PUBLISHED,
              category: { isActive: true },
              variants: { some: { isActive: true } },
            },
          },
          select: { id: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return collections.map(({ products, ...collection }) =>
      publicCollectionSchema.parse({
        ...collection,
        productCount: products.length,
      }),
    );
  }

  async listPublicProducts(query: ProductListQuery) {
    const priceRange: Prisma.BigIntFilter = {};
    if (query.minPrice !== undefined) priceRange.gte = query.minPrice;
    if (query.maxPrice !== undefined) priceRange.lte = query.maxPrice;

    const variantFilter: Prisma.ProductVariantWhereInput = { isActive: true };
    if (query.size)
      variantFilter.size = { equals: query.size, mode: 'insensitive' };
    if (query.color)
      variantFilter.color = { equals: query.color, mode: 'insensitive' };
    if (Object.keys(priceRange).length > 0) {
      variantFilter.pricePoisha = priceRange;
    }

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.PUBLISHED,
      category: {
        isActive: true,
        ...(query.category ? { slug: query.category } : {}),
      },
      variants: { some: variantFilter },
      ...(query.collection
        ? {
            collections: {
              some: {
                collection: {
                  slug: query.collection,
                  isPublished: true,
                },
              },
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.sort === 'name_asc'
        ? [{ name: 'asc' }, { id: 'asc' }]
        : query.sort === 'price_asc'
          ? [{ minPricePoisha: 'asc' }, { id: 'asc' }]
          : query.sort === 'price_desc'
            ? [{ minPricePoisha: 'desc' }, { id: 'asc' }]
            : [{ createdAt: 'desc' }, { id: 'asc' }];

    const skip = (query.page - 1) * query.limit;
    const [total, records] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: publicProductInclude,
        orderBy,
        skip,
        take: query.limit,
      }),
    ]);

    return {
      data: records.map(toPublicProduct),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async getPublicProduct(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        slug,
        status: ProductStatus.PUBLISHED,
        category: { isActive: true },
        variants: { some: { isActive: true } },
      },
      include: publicProductInclude,
    });
    if (!product) {
      throw new HttpError(404, 'NOT_FOUND', 'Product not found');
    }
    return toPublicProduct(product);
  }

  async getPublicVariants(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        status: ProductStatus.PUBLISHED,
        category: { isActive: true },
        variants: { some: { isActive: true } },
      },
      select: { id: true },
    });
    if (!product) {
      throw new HttpError(404, 'NOT_FOUND', 'Product not found');
    }

    const variants = await this.prisma.productVariant.findMany({
      where: { productId, isActive: true },
      select: {
        id: true,
        name: true,
        size: true,
        color: true,
        attributes: true,
        pricePoisha: true,
        compareAtPricePoisha: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return variants.map(toProductVariant);
  }

  async listAdminCategories() {
    return this.prisma.category.findMany({
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async createCategory(input: CreateCategoryInput) {
    if (input.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: input.parentId, isActive: true },
        select: { id: true },
      });
      if (!parent) {
        throw new HttpError(404, 'NOT_FOUND', 'Parent category not found');
      }
    }

    return this.prisma.category.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        isActive: input.isActive,
        ...(input.parentId
          ? { parent: { connect: { id: input.parentId } } }
          : {}),
      },
    });
  }

  async updateCategory(categoryId: string, input: UpdateCategoryInput) {
    return this.prisma.$transaction(async (transaction) => {
      const category = await transaction.category.findUnique({
        where: { id: categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new HttpError(404, 'NOT_FOUND', 'Category not found');
      }

      if (input.parentId !== undefined && input.parentId !== null) {
        let parentId: string | null = input.parentId;
        while (parentId) {
          if (parentId === categoryId) {
            throw new HttpError(
              409,
              'CATEGORY_CYCLE',
              'A category cannot be its own ancestor',
            );
          }
          const parentCategory: { parentId: string | null } | null =
            await transaction.category.findUnique({
              where: { id: parentId },
              select: { parentId: true },
            });
          if (!parentCategory) {
            throw new HttpError(404, 'NOT_FOUND', 'Parent category not found');
          }
          parentId = parentCategory.parentId;
        }
      }

      const data: Prisma.CategoryUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.slug !== undefined) data.slug = input.slug;
      if (input.description !== undefined) data.description = input.description;
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (input.parentId !== undefined) {
        data.parent = input.parentId
          ? { connect: { id: input.parentId } }
          : { disconnect: true };
      }

      return transaction.category.update({
        where: { id: categoryId },
        data,
      });
    });
  }

  async listAdminProducts() {
    const products = await this.prisma.product.findMany({
      include: adminProductInclude,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    });
    return products.map(toAdminProduct);
  }

  async createProduct(input: CreateProductInput) {
    const activeVariantCount = input.variants.filter(
      (variant) => variant.isActive,
    ).length;
    if (input.status === ProductStatus.PUBLISHED && activeVariantCount === 0) {
      throw new HttpError(
        422,
        'PRODUCT_NOT_READY',
        'A published product needs at least one active variant',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const category = await transaction.category.findFirst({
        where: { id: input.categoryId, isActive: true },
        select: { id: true },
      });
      if (!category) {
        throw new HttpError(404, 'NOT_FOUND', 'Active category not found');
      }

      const product = await transaction.product.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description,
          fabric: input.fabric ?? null,
          careInstructions: input.careInstructions ?? null,
          status: input.status,
          allowReadyStock: input.allowReadyStock,
          allowMadeToOrder: input.allowMadeToOrder,
          minPricePoisha: minimumActivePrice(input.variants),
          category: { connect: { id: category.id } },
          variants: {
            create: input.variants.map((variant) => ({
              sku: variant.sku,
              name: variant.name,
              size: variant.size ?? null,
              color: variant.color ?? null,
              attributes: variant.attributes,
              pricePoisha: variant.pricePoisha,
              compareAtPricePoisha: variant.compareAtPricePoisha ?? null,
              isActive: variant.isActive,
            })),
          },
          images: {
            create: input.images.map((image) => ({
              imageUrl: image.imageUrl,
              altText: image.altText,
              sortOrder: image.sortOrder,
              isPrimary: image.isPrimary,
            })),
          },
        },
        include: adminProductInclude,
      });

      return toAdminProduct(product);
    });
  }

  async updateProduct(productId: string, input: UpdateProductInput) {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.product.findUnique({
        where: { id: productId },
        select: {
          categoryId: true,
          status: true,
          allowReadyStock: true,
          allowMadeToOrder: true,
        },
      });
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Product not found');
      }

      const readyStock = input.allowReadyStock ?? existing.allowReadyStock;
      const madeToOrder = input.allowMadeToOrder ?? existing.allowMadeToOrder;
      if (!readyStock && !madeToOrder) {
        throw new HttpError(
          422,
          'INVALID_FULFILLMENT',
          'Enable at least one fulfillment method',
        );
      }

      const categoryId = input.categoryId ?? existing.categoryId;
      const status = input.status ?? existing.status;
      const category = await transaction.category.findFirst({
        where: { id: categoryId, isActive: true },
        select: { id: true },
      });
      if (!category) {
        throw new HttpError(404, 'NOT_FOUND', 'Active category not found');
      }

      if (status === ProductStatus.PUBLISHED) {
        const activeVariants = await transaction.productVariant.count({
          where: { productId, isActive: true },
        });
        if (activeVariants === 0) {
          throw new HttpError(
            422,
            'PRODUCT_NOT_READY',
            'A published product needs at least one active variant',
          );
        }
      }

      const data: Prisma.ProductUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.slug !== undefined) data.slug = input.slug;
      if (input.description !== undefined) data.description = input.description;
      if (input.fabric !== undefined) data.fabric = input.fabric;
      if (input.careInstructions !== undefined) {
        data.careInstructions = input.careInstructions;
      }
      if (input.status !== undefined) data.status = input.status;
      if (input.allowReadyStock !== undefined) {
        data.allowReadyStock = input.allowReadyStock;
      }
      if (input.allowMadeToOrder !== undefined) {
        data.allowMadeToOrder = input.allowMadeToOrder;
      }
      if (input.categoryId !== undefined) {
        data.category = { connect: { id: input.categoryId } };
      }

      const product = await transaction.product.update({
        where: { id: productId },
        data,
        include: adminProductInclude,
      });
      return toAdminProduct(product);
    });
  }

  async addProductVariant(productId: string, input: CreateProductVariantInput) {
    return this.prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findUnique({
        where: { id: productId },
        select: { status: true },
      });
      if (!product) {
        throw new HttpError(404, 'NOT_FOUND', 'Product not found');
      }
      if (product.status === ProductStatus.PUBLISHED && !input.isActive) {
        const activeVariants = await transaction.productVariant.count({
          where: { productId, isActive: true },
        });
        if (activeVariants === 0) {
          throw new HttpError(
            422,
            'PRODUCT_NOT_READY',
            'A published product needs an active variant',
          );
        }
      }

      const variant = await transaction.productVariant.create({
        data: {
          productId,
          sku: input.sku,
          name: input.name,
          size: input.size ?? null,
          color: input.color ?? null,
          attributes: input.attributes,
          pricePoisha: input.pricePoisha,
          compareAtPricePoisha: input.compareAtPricePoisha ?? null,
          isActive: input.isActive,
        },
      });
      await refreshProductMinimumPrice(transaction, productId);
      return {
        ...variant,
        pricePoisha: variant.pricePoisha.toString(),
        compareAtPricePoisha: variant.compareAtPricePoisha?.toString() ?? null,
      };
    });
  }

  async updateProductVariant(
    productId: string,
    variantId: string,
    input: UpdateProductVariantInput,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.productVariant.findFirst({
        where: { id: variantId, productId },
        select: { isActive: true },
      });
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Product variant not found');
      }

      const product = await transaction.product.findUniqueOrThrow({
        where: { id: productId },
        select: { status: true },
      });
      if (
        product.status === ProductStatus.PUBLISHED &&
        input.isActive === false
      ) {
        const activeVariants = await transaction.productVariant.count({
          where: { productId, isActive: true },
        });
        if (existing.isActive && activeVariants <= 1) {
          throw new HttpError(
            409,
            'PRODUCT_NOT_READY',
            'Archive the product before disabling its final active variant',
          );
        }
      }

      const data: Prisma.ProductVariantUpdateManyMutationInput = {};
      if (input.sku !== undefined) data.sku = input.sku;
      if (input.name !== undefined) data.name = input.name;
      if (input.size !== undefined) data.size = input.size;
      if (input.color !== undefined) data.color = input.color;
      if (input.attributes !== undefined) data.attributes = input.attributes;
      if (input.pricePoisha !== undefined) {
        data.pricePoisha = input.pricePoisha;
      }
      if (input.compareAtPricePoisha !== undefined) {
        data.compareAtPricePoisha = input.compareAtPricePoisha;
      }
      if (input.isActive !== undefined) data.isActive = input.isActive;

      const updated = await transaction.productVariant.updateMany({
        where: { id: variantId, productId },
        data,
      });
      if (updated.count === 0) {
        throw new HttpError(404, 'NOT_FOUND', 'Product variant not found');
      }

      await refreshProductMinimumPrice(transaction, productId);
      const variant = await transaction.productVariant.findUniqueOrThrow({
        where: { id: variantId },
      });
      return {
        ...variant,
        attributes: variant.attributes,
        pricePoisha: variant.pricePoisha.toString(),
        compareAtPricePoisha: variant.compareAtPricePoisha?.toString() ?? null,
      };
    });
  }

  async addProductImage(productId: string, input: CreateProductImageInput) {
    return this.prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findUnique({
        where: { id: productId },
        select: { id: true },
      });
      if (!product) {
        throw new HttpError(404, 'NOT_FOUND', 'Product not found');
      }
      if (input.isPrimary) {
        // Serialize competing primary-image assignments on the product document.
        await transaction.product.update({
          where: { id: productId },
          data: { updatedAt: new Date() },
        });
        await transaction.productImage.updateMany({
          where: { productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return transaction.productImage.create({
        data: { ...input, productId },
      });
    });
  }

  async listAdminCollections() {
    const collections = await this.prisma.collection.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    });
    return collections.map(({ _count, ...collection }) => ({
      ...collection,
      productCount: _count.products,
    }));
  }

  async createCollection(input: CreateCollectionInput) {
    if (input.productIds.length > 0) {
      const count = await this.prisma.product.count({
        where: { id: { in: input.productIds } },
      });
      if (count !== input.productIds.length) {
        throw new HttpError(404, 'NOT_FOUND', 'One or more products not found');
      }
    }

    const collection = await this.prisma.collection.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        isPublished: input.isPublished,
        products: {
          create: input.productIds.map((productId, position) => ({
            productId,
            position,
          })),
        },
      },
      include: { _count: { select: { products: true } } },
    });
    const { _count, ...collectionData } = collection;
    return {
      ...collectionData,
      productCount: _count.products,
    };
  }

  async updateCollection(collectionId: string, input: UpdateCollectionInput) {
    const data: Prisma.CollectionUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.description !== undefined) data.description = input.description;
    if (input.isPublished !== undefined) data.isPublished = input.isPublished;

    const collection = await this.prisma.collection.update({
      where: { id: collectionId },
      data,
      include: { _count: { select: { products: true } } },
    });
    const { _count, ...collectionData } = collection;
    return {
      ...collectionData,
      productCount: _count.products,
    };
  }
}
