import { PrismaClient } from '@prisma/client';

let prisma: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  prisma ??= new PrismaClient();
  return prisma;
}

export {
  DeliveryArea,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ProductStatus,
  RoleCode,
} from '@prisma/client';
export type {
  Address,
  CustomerProfile,
  Order,
  Role,
  StoreSetting,
  User,
  UserRole,
} from '@prisma/client';
