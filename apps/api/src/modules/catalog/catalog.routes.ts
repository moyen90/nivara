import { Router } from 'express';
import { RoleCode } from '@nivara/database';
import { apiSuccess } from '@nivara/shared';
import {
  createCategorySchema,
  createCollectionSchema,
  createProductImageSchema,
  createProductSchema,
  createProductVariantSchema,
  productListQuerySchema,
  updateCategorySchema,
  updateCollectionSchema,
  updateProductSchema,
  updateProductVariantSchema,
  mongoObjectIdSchema,
} from '@nivara/validation';
import { requireAnyRole, requireAuth } from '../auth/auth.middleware.js';
import type { IdentityService } from '../auth/auth.types.js';
import { CatalogService } from './catalog.service.js';

export function createCatalogRouter(
  catalogService: CatalogService,
  identityService: IdentityService,
): Router {
  const router = Router();
  const authenticate = requireAuth(identityService);
  const manageCatalog = requireAnyRole(RoleCode.OWNER, RoleCode.MANAGER);

  router.get('/categories', async (_request, response) => {
    const categories = await catalogService.listPublicCategories();
    response
      .status(200)
      .json(apiSuccess(categories, response.locals.requestId));
  });

  router.get('/collections', async (_request, response) => {
    const collections = await catalogService.listPublicCollections();
    response
      .status(200)
      .json(apiSuccess(collections, response.locals.requestId));
  });

  router.get('/products', async (request, response) => {
    const query = productListQuerySchema.parse(request.query);
    const result = await catalogService.listPublicProducts(query);
    response.status(200).json({
      success: true,
      data: result.data,
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
        requestId: response.locals.requestId,
      },
    });
  });

  router.get('/products/:slug', async (request, response) => {
    const product = await catalogService.getPublicProduct(request.params.slug);
    response.status(200).json(apiSuccess(product, response.locals.requestId));
  });

  router.get('/products/:productId/variants', async (request, response) => {
    const productId = mongoObjectIdSchema.parse(request.params.productId);
    const variants = await catalogService.getPublicVariants(productId);
    response.status(200).json(apiSuccess(variants, response.locals.requestId));
  });

  router.get(
    '/admin/categories',
    authenticate,
    manageCatalog,
    async (_request, response) => {
      const categories = await catalogService.listAdminCategories();
      response
        .status(200)
        .json(apiSuccess(categories, response.locals.requestId));
    },
  );

  router.post(
    '/admin/categories',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const input = createCategorySchema.parse(request.body);
      const category = await catalogService.createCategory(input);
      response
        .status(201)
        .json(apiSuccess(category, response.locals.requestId));
    },
  );

  router.patch(
    '/admin/categories/:categoryId',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const categoryId = mongoObjectIdSchema.parse(request.params.categoryId);
      const input = updateCategorySchema.parse(request.body);
      const category = await catalogService.updateCategory(categoryId, input);
      response
        .status(200)
        .json(apiSuccess(category, response.locals.requestId));
    },
  );

  router.get(
    '/admin/products',
    authenticate,
    manageCatalog,
    async (_request, response) => {
      const products = await catalogService.listAdminProducts();
      response
        .status(200)
        .json(apiSuccess(products, response.locals.requestId));
    },
  );

  router.post(
    '/admin/products',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const input = createProductSchema.parse(request.body);
      const product = await catalogService.createProduct(input);
      response.status(201).json(apiSuccess(product, response.locals.requestId));
    },
  );

  router.patch(
    '/admin/products/:productId',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const productId = mongoObjectIdSchema.parse(request.params.productId);
      const input = updateProductSchema.parse(request.body);
      const product = await catalogService.updateProduct(productId, input);
      response.status(200).json(apiSuccess(product, response.locals.requestId));
    },
  );

  router.post(
    '/admin/products/:productId/variants',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const productId = mongoObjectIdSchema.parse(request.params.productId);
      const input = createProductVariantSchema.parse(request.body);
      const variant = await catalogService.addProductVariant(productId, input);
      response.status(201).json(apiSuccess(variant, response.locals.requestId));
    },
  );

  router.patch(
    '/admin/products/:productId/variants/:variantId',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const productId = mongoObjectIdSchema.parse(request.params.productId);
      const variantId = mongoObjectIdSchema.parse(request.params.variantId);
      const input = updateProductVariantSchema.parse(request.body);
      const variant = await catalogService.updateProductVariant(
        productId,
        variantId,
        input,
      );
      response.status(200).json(apiSuccess(variant, response.locals.requestId));
    },
  );

  router.post(
    '/admin/products/:productId/images',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const productId = mongoObjectIdSchema.parse(request.params.productId);
      const input = createProductImageSchema.parse(request.body);
      const image = await catalogService.addProductImage(productId, input);
      response.status(201).json(apiSuccess(image, response.locals.requestId));
    },
  );

  router.get(
    '/admin/collections',
    authenticate,
    manageCatalog,
    async (_request, response) => {
      const collections = await catalogService.listAdminCollections();
      response
        .status(200)
        .json(apiSuccess(collections, response.locals.requestId));
    },
  );

  router.post(
    '/admin/collections',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const input = createCollectionSchema.parse(request.body);
      const collection = await catalogService.createCollection(input);
      response
        .status(201)
        .json(apiSuccess(collection, response.locals.requestId));
    },
  );

  router.patch(
    '/admin/collections/:collectionId',
    authenticate,
    manageCatalog,
    async (request, response) => {
      const collectionId = mongoObjectIdSchema.parse(
        request.params.collectionId,
      );
      const input = updateCollectionSchema.parse(request.body);
      const collection = await catalogService.updateCollection(
        collectionId,
        input,
      );
      response
        .status(200)
        .json(apiSuccess(collection, response.locals.requestId));
    },
  );

  return router;
}
