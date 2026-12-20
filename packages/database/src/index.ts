import { PrismaClient } from '@prisma/client';

let prisma: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  prisma ??= new PrismaClient();
  return prisma;
}

export { Prisma, PrismaClient, ProductStatus, RoleCode } from '@prisma/client';
export type {
  Address,
  CustomerProfile,
  Role,
  User,
  UserRole,
} from '@prisma/client';
