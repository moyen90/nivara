import { Router } from 'express';
import { apiSuccess } from '@nivara/shared';
import {
  addressIdSchema,
  createAddressSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '@nivara/validation';
import { requireAuth } from '../auth/auth.middleware.js';
import type { IdentityService } from '../auth/auth.types.js';
import { CustomerService } from './customer.service.js';

export function createCustomerRouter(
  customerService: CustomerService,
  identityService: IdentityService,
): Router {
  const router = Router();
  const authenticate = requireAuth(identityService);

  router.post('/auth/session', authenticate, (_request, response) => {
    response
      .status(200)
      .json(apiSuccess({ synced: true }, response.locals.requestId));
  });

  router.get('/me', authenticate, async (_request, response) => {
    const profile = await customerService.getProfile(
      response.locals.authUser.id,
    );
    response.status(200).json(apiSuccess(profile, response.locals.requestId));
  });

  router.patch('/me', authenticate, async (request, response) => {
    const input = updateProfileSchema.parse(request.body);
    const profile = await customerService.updateProfile(
      response.locals.authUser.id,
      input,
    );
    response.status(200).json(apiSuccess(profile, response.locals.requestId));
  });

  router.get('/me/addresses', authenticate, async (_request, response) => {
    const addresses = await customerService.listAddresses(
      response.locals.authUser.id,
    );
    response.status(200).json(apiSuccess(addresses, response.locals.requestId));
  });

  router.post('/me/addresses', authenticate, async (request, response) => {
    const input = createAddressSchema.parse(request.body);
    const address = await customerService.createAddress(
      response.locals.authUser.id,
      input,
    );
    response.status(201).json(apiSuccess(address, response.locals.requestId));
  });

  router.patch(
    '/me/addresses/:addressId',
    authenticate,
    async (request, response) => {
      const addressId = addressIdSchema.parse(request.params.addressId);
      const input = updateAddressSchema.parse(request.body);
      const address = await customerService.updateAddress(
        response.locals.authUser.id,
        addressId,
        input,
      );
      response.status(200).json(apiSuccess(address, response.locals.requestId));
    },
  );

  router.delete(
    '/me/addresses/:addressId',
    authenticate,
    async (request, response) => {
      const addressId = addressIdSchema.parse(request.params.addressId);
      await customerService.deleteAddress(
        response.locals.authUser.id,
        addressId,
      );
      response.status(204).end();
    },
  );

  return router;
}
