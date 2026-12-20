import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@nivara/database';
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
});
