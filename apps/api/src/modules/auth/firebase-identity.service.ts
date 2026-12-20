import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { PrismaClient, RoleCode } from '@nivara/database';
import { HttpError } from '../../lib/http-error.js';
import type { AuthenticatedUser, IdentityService } from './auth.types.js';

const invalidTokenCodes = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/user-disabled',
]);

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

function firebaseVerifier(
  token: string,
  projectId: string,
): Promise<DecodedIdToken> {
  const firebaseApp =
    getApps().find((app) => app.name === '[DEFAULT]') ??
    initializeApp({
      credential: applicationDefault(),
      projectId,
    });

  return getAuth(firebaseApp).verifyIdToken(token, true);
}

export class FirebaseIdentityService implements IdentityService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly projectId: string,
    private readonly verifyToken = firebaseVerifier,
  ) {}

  async authenticate(idToken: string): Promise<AuthenticatedUser> {
    let decodedToken: DecodedIdToken;
    try {
      decodedToken = await this.verifyToken(idToken, this.projectId);
    } catch (error) {
      if (invalidTokenCodes.has(getErrorCode(error) ?? '')) {
        throw new HttpError(401, 'INVALID_TOKEN', 'The ID token is invalid');
      }
      throw error;
    }

    const emailNormalized = decodedToken.email
      ? decodedToken.email.trim().toLowerCase()
      : null;
    const identityLookupKey = `firebase:${decodedToken.uid}`;

    const user = await this.prisma.$transaction(async (transaction) => {
      const customerRole = await transaction.role.findUnique({
        where: { code: RoleCode.CUSTOMER },
      });
      if (!customerRole) {
        throw new Error('Required CUSTOMER role is missing; seed roles first.');
      }

      const localUser = await transaction.user.upsert({
        where: { firebaseUid: decodedToken.uid },
        create: {
          firebaseUid: decodedToken.uid,
          emailNormalized,
          emailLookupKey: emailNormalized
            ? `email:${emailNormalized}`
            : identityLookupKey,
          emailVerified: decodedToken.email_verified ?? false,
          phoneLookupKey: identityLookupKey,
          displayName:
            typeof decodedToken.name === 'string'
              ? decodedToken.name.slice(0, 120)
              : null,
          customerProfile: { create: {} },
        },
        update: {
          emailNormalized,
          emailLookupKey: emailNormalized
            ? `email:${emailNormalized}`
            : identityLookupKey,
          emailVerified: decodedToken.email_verified ?? false,
        },
      });

      await transaction.customerProfile.upsert({
        where: { userId: localUser.id },
        update: {},
        create: { userId: localUser.id },
      });

      await transaction.userRole.upsert({
        where: {
          userId_roleId: {
            userId: localUser.id,
            roleId: customerRole.id,
          },
        },
        update: {},
        create: {
          userId: localUser.id,
          roleId: customerRole.id,
        },
      });

      return transaction.user.findUniqueOrThrow({
        where: { id: localUser.id },
        include: { roles: { include: { role: true } } },
      });
    });

    return {
      id: user.id,
      firebaseUid: user.firebaseUid,
      emailNormalized: user.emailNormalized,
      displayName: user.displayName,
      roles: user.roles.map(({ role }) => role.code),
    };
  }
}
