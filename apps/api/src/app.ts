import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import helmet from 'helmet';
import { getPrismaClient, Prisma, type PrismaClient } from '@nivara/database';
import { apiFailure, apiSuccess } from '@nivara/shared';
import { ZodError } from 'zod';
import { HttpError } from './lib/http-error.js';
import type { IdentityService } from './modules/auth/auth.types.js';
import { FirebaseIdentityService } from './modules/auth/firebase-identity.service.js';
import { CatalogService } from './modules/catalog/catalog.service.js';
import { createCatalogRouter } from './modules/catalog/catalog.routes.js';
import { CustomerService } from './modules/customers/customer.service.js';
import { createCustomerRouter } from './modules/customers/customer.routes.js';
import { CheckoutService } from './modules/checkout/checkout.service.js';
import { createCheckoutRouter } from './modules/checkout/checkout.routes.js';

interface AppDependencies {
  prisma?: PrismaClient;
  identityService?: IdentityService;
  checkoutService?: CheckoutService;
  readinessCheck?: () => Promise<void>;
}

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }
  return undefined;
}

function getFirebaseAuthErrorMessage(error: unknown): string | undefined {
  if (!(error instanceof Error) || !getErrorCode(error)?.startsWith('auth/')) {
    return undefined;
  }

  return error.message
    .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, '[REDACTED]')
    .replace(/([?&](?:key|access_token|id_token|token)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 500);
}

export function createApp(
  corsOrigin: string,
  dependencies: AppDependencies = {},
): express.Express {
  const app = express();
  const prisma = dependencies.prisma ?? getPrismaClient();
  const identityService =
    dependencies.identityService ??
    new FirebaseIdentityService(prisma, process.env.FIREBASE_PROJECT_ID ?? '');
  const customerService = new CustomerService(prisma);
  const catalogService = new CatalogService(prisma);
  const checkoutService =
    dependencies.checkoutService ?? new CheckoutService(prisma);

  app.use((_request, response, next) => {
    response.locals.requestId = randomUUID();
    response.setHeader('x-request-id', response.locals.requestId);
    next();
  });
  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.get('/healthz', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.get('/readyz', async (_request, response) => {
    try {
      if (dependencies.readinessCheck) {
        await dependencies.readinessCheck();
      } else {
        await prisma.$runCommandRaw({ ping: 1 });
      }
      response.status(200).json({ status: 'ready' });
    } catch {
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'readiness_check_failed',
          requestId: response.locals.requestId,
        }),
      );
      response.status(503).json({ status: 'not_ready' });
    }
  });

  app.get('/api/v1/health', (_request, response) => {
    response
      .status(200)
      .json(apiSuccess({ status: 'ok' }, response.locals.requestId));
  });

  app.use('/api/v1', createCustomerRouter(customerService, identityService));
  app.use('/api/v1', createCatalogRouter(catalogService, identityService));
  app.use('/api/v1', createCheckoutRouter(checkoutService, identityService));

  app.use((_request, response) => {
    response
      .status(404)
      .json(
        apiFailure('NOT_FOUND', 'Route not found', response.locals.requestId),
      );
  });

  app.use(
    (
      error: unknown,
      _request: Request,
      response: Response,
      next: NextFunction,
    ) => {
      if (response.headersSent) {
        next(error);
        return;
      }

      if (error instanceof SyntaxError && 'body' in error) {
        response
          .status(400)
          .json(
            apiFailure(
              'INVALID_JSON',
              'Malformed JSON request body',
              response.locals.requestId,
            ),
          );
        return;
      }

      if (error instanceof ZodError) {
        response.status(400).json(
          apiFailure(
            'VALIDATION_ERROR',
            'Invalid request',
            response.locals.requestId,
            error.issues.map((issue) => ({
              field: issue.path.join('.') || 'request',
              message: issue.message,
            })),
          ),
        );
        return;
      }

      if (error instanceof HttpError) {
        response
          .status(error.status)
          .json(
            apiFailure(error.code, error.message, response.locals.requestId),
          );
        return;
      }

      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          response
            .status(409)
            .json(
              apiFailure(
                'RESOURCE_CONFLICT',
                'A record with these details already exists',
                response.locals.requestId,
              ),
            );
          return;
        }
        if (error.code === 'P2025') {
          response
            .status(404)
            .json(
              apiFailure(
                'NOT_FOUND',
                'Resource not found',
                response.locals.requestId,
              ),
            );
          return;
        }
      }

      console.error(
        JSON.stringify({
          level: 'error',
          event: 'request_failed',
          requestId: response.locals.requestId,
          errorType: error instanceof Error ? error.name : 'UnknownError',
          errorCode: getErrorCode(error),
          errorMessage: getFirebaseAuthErrorMessage(error),
        }),
      );
      response
        .status(500)
        .json(
          apiFailure(
            'INTERNAL_SERVER_ERROR',
            'An unexpected error occurred',
            response.locals.requestId,
          ),
        );
    },
  );

  return app;
}
