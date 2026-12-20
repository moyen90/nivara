import type { RoleCode } from '@nivara/database';

export interface AuthenticatedUser {
  id: string;
  firebaseUid: string;
  emailNormalized: string | null;
  displayName: string | null;
  roles: RoleCode[];
}

export interface IdentityService {
  authenticate(idToken: string): Promise<AuthenticatedUser>;
}
