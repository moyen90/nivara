import type { RequestHandler } from 'express';
import type { RoleCode } from '@nivara/database';
import { HttpError } from '../../lib/http-error.js';
import type { IdentityService } from './auth.types.js';

export function requireAuth(identityService: IdentityService): RequestHandler {
  return async (request, response, next) => {
    const authorization = request.get('authorization');
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
    const idToken = match?.[1];
    if (!idToken) {
      next(new HttpError(401, 'UNAUTHENTICATED', 'Authentication is required'));
      return;
    }

    response.locals.authUser = await identityService.authenticate(idToken);
    next();
  };
}

export function requireAnyRole(...roles: RoleCode[]): RequestHandler {
  return (_request, response, next) => {
    if (!roles.some((role) => response.locals.authUser.roles.includes(role))) {
      next(new HttpError(403, 'FORBIDDEN', 'You are not allowed to do this'));
      return;
    }
    next();
  };
}
