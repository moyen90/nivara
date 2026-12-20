import 'express';
import type { AuthenticatedUser } from '../modules/auth/auth.types.js';

declare global {
  namespace Express {
    interface Locals {
      requestId: string;
      authUser: AuthenticatedUser;
    }
  }
}
