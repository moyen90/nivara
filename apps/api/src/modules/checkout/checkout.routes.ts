import { Router, type Request } from 'express';
import { RoleCode } from '@nivara/database';
import { apiSuccess } from '@nivara/shared';
import {
  checkoutOrderInputSchema,
  deliverySettingsSchema,
} from '@nivara/validation';
import { HttpError } from '../../lib/http-error.js';
import {
  requireAnyRole,
  requireAuth,
} from '../auth/auth.middleware.js';
import type { IdentityService } from '../auth/auth.types.js';
import { CheckoutService } from './checkout.service.js';

function requestParameters(request: Request): Record<string, string> {
  const parameters: Record<string, string> = {};
  for (const source of [request.query, request.body]) {
    if (typeof source !== 'object' || source === null) continue;
    for (const [key, value] of Object.entries(source)) {
      if (typeof value === 'string') parameters[key] = value;
    }
  }
  return parameters;
}

function getCallbackValue(
  parameters: Record<string, string>,
  key: string,
): string {
  const value = parameters[key];
  if (!value) {
    throw new HttpError(400, 'INVALID_PAYMENT_CALLBACK', 'Invalid payment callback');
  }
  return value;
}

export function createCheckoutRouter(
  checkoutService: CheckoutService,
  identityService: IdentityService,
): Router {
  const router = Router();
  const authenticate = requireAuth(identityService);
  const manageSettings = requireAnyRole(RoleCode.OWNER, RoleCode.MANAGER);

  router.get('/checkout/config', async (_request, response) => {
    const config = await checkoutService.getConfiguration();
    response.status(200).json(apiSuccess(config, response.locals.requestId));
  });

  router.post('/checkout/orders', authenticate, async (request, response) => {
    const input = checkoutOrderInputSchema.parse(request.body);
    const order = await checkoutService.createOrder(
      response.locals.authUser.id,
      input,
    );
    response.status(201).json(apiSuccess(order, response.locals.requestId));
  });

  router.get(
    '/me/orders/:orderNumber',
    authenticate,
    async (request, response) => {
      const { orderNumber } = request.params;
      if (typeof orderNumber !== 'string') {
        throw new HttpError(400, 'INVALID_ORDER_NUMBER', 'Invalid order number');
      }
      const order = await checkoutService.getCustomerOrder(
        response.locals.authUser.id,
        orderNumber,
      );
      response.status(200).json(apiSuccess(order, response.locals.requestId));
    },
  );

  router.get(
    '/admin/settings/delivery',
    authenticate,
    manageSettings,
    async (_request, response) => {
      const settings = await checkoutService.getDeliverySettings();
      response
        .status(200)
        .json(apiSuccess(settings, response.locals.requestId));
    },
  );

  router.patch(
    '/admin/settings/delivery',
    authenticate,
    manageSettings,
    async (request, response) => {
      const settings = deliverySettingsSchema.parse(request.body);
      const updated = await checkoutService.updateDeliverySettings(
        settings.insideDhakaDeliveryFeePoisha,
        settings.outsideDhakaDeliveryFeePoisha,
      );
      response.status(200).json(apiSuccess(updated, response.locals.requestId));
    },
  );

  router.post(
    '/payments/sslcommerz/success',
    async (request, response) => {
      const parameters = requestParameters(request);
      const orderNumber = await checkoutService.handleSslCommerzCallback(
        parameters,
      );
      const outcome = parameters.val_id ? 'returned' : 'unverified';
      response.redirect(
        303,
        `${checkoutService.webAppUrl}/checkout/confirmation?orderNumber=${encodeURIComponent(orderNumber)}&result=${outcome}`,
      );
    },
  );

  router.post('/payments/sslcommerz/fail', async (request, response) => {
    const parameters = requestParameters(request);
    const orderNumber = await checkoutService.handleSslCommerzCallback(
      parameters,
    );
    response.redirect(
      303,
      `${checkoutService.webAppUrl}/checkout/confirmation?orderNumber=${encodeURIComponent(orderNumber)}&result=failed`,
    );
  });

  router.post('/payments/sslcommerz/cancel', async (request, response) => {
    const parameters = requestParameters(request);
    const orderNumber = await checkoutService.handleSslCommerzCallback(
      parameters,
    );
    response.redirect(
      303,
      `${checkoutService.webAppUrl}/checkout/confirmation?orderNumber=${encodeURIComponent(orderNumber)}&result=cancelled`,
    );
  });

  router.post('/payments/sslcommerz/ipn', async (request, response) => {
    await checkoutService.handleSslCommerzCallback(
      requestParameters(request),
    );
    response.status(200).send('OK');
  });

  router.get('/payments/bkash/callback', async (request, response) => {
    const parameters = requestParameters(request);
    const paymentId = getCallbackValue(parameters, 'paymentID');
    const status = getCallbackValue(parameters, 'status');
    const orderNumber = await checkoutService.handleBkashCallback(
      paymentId,
      status,
    );
    response.redirect(
      303,
      `${checkoutService.webAppUrl}/checkout/confirmation?orderNumber=${encodeURIComponent(orderNumber)}&result=${encodeURIComponent(status)}`,
    );
  });

  return router;
}
