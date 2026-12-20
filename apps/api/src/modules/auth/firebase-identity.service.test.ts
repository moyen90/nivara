import { afterAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient, RoleCode } from '@nivara/database';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { FirebaseIdentityService } from './firebase-identity.service.js';

const prisma = new PrismaClient();

afterAll(async () => {
  await prisma.$disconnect();
});

describe('FirebaseIdentityService', () => {
  it('rejects expired Firebase ID tokens as unauthenticated', async () => {
    const identityService = new FirebaseIdentityService(
      prisma,
      'nivara-test',
      async () => {
        throw { code: 'auth/id-token-expired' };
      },
    );

    await expect(
      identityService.authenticate('expired-token'),
    ).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_TOKEN',
    });
  });

  it('creates the customer role when provisioning the first Firebase user', async () => {
    const customerRole = { id: 'customer-role-id', code: RoleCode.CUSTOMER };
    const localUser = {
      id: 'customer-id',
      firebaseUid: 'firebase-customer-uid',
    };
    const persistedUser = {
      ...localUser,
      emailNormalized: 'customer@example.com',
      displayName: 'Nivara Customer',
      roles: [{ role: customerRole }],
    };
    const transaction = {
      role: { upsert: vi.fn().mockResolvedValue(customerRole) },
      user: {
        upsert: vi.fn().mockResolvedValue(localUser),
        findUniqueOrThrow: vi.fn().mockResolvedValue(persistedUser),
      },
      customerProfile: { upsert: vi.fn().mockResolvedValue({}) },
      userRole: { upsert: vi.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: vi.fn(
        (operation: (value: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    } as unknown as PrismaClient;
    const decodedToken: DecodedIdToken = {
      aud: 'nivara-test',
      auth_time: 1,
      exp: 9_999_999_999,
      firebase: {
        identities: { email: ['customer@example.com'] },
        sign_in_provider: 'password',
      },
      iat: 1,
      iss: 'https://securetoken.google.com/nivara-test',
      sub: localUser.firebaseUid,
      user_id: localUser.firebaseUid,
      uid: localUser.firebaseUid,
      email: 'customer@example.com',
      email_verified: true,
      name: 'Nivara Customer',
    };
    const identityService = new FirebaseIdentityService(
      prisma,
      'nivara-test',
      async () => decodedToken,
    );

    await expect(
      identityService.authenticate('valid-token'),
    ).resolves.toMatchObject({
      id: localUser.id,
      roles: [RoleCode.CUSTOMER],
    });
    expect(transaction.role.upsert).toHaveBeenCalledWith({
      where: { code: RoleCode.CUSTOMER },
      update: {},
      create: { code: RoleCode.CUSTOMER },
    });
  });
});
