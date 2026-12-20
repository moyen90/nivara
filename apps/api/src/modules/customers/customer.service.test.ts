import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@nivara/database';
import { CustomerService } from './customer.service.js';

const prisma = new PrismaClient();
const customerService = new CustomerService(prisma);

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('customer address ownership', () => {
  it('scopes address deletion to the authenticated customer', async () => {
    const deleteMany = vi
      .spyOn(prisma.address, 'deleteMany')
      .mockResolvedValue({ count: 0 });

    await expect(
      customerService.deleteAddress(
        'owner-user-id',
        'another-customers-address-id',
      ),
    ).rejects.toMatchObject({ status: 404 });

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'another-customers-address-id',
        userId: 'owner-user-id',
      },
    });
  });
});
