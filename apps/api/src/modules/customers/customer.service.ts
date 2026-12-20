import { Prisma, PrismaClient, type Address } from '@nivara/database';
import type {
  CreateAddressInput,
  UpdateAddressInput,
  UpdateProfileInput,
} from '@nivara/validation';
import { HttpError } from '../../lib/http-error.js';

export interface AddressDto {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  upazilaThana: string;
  area: string;
  addressLine: string;
  postalCode: string | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function toAddressDto(address: Address): AddressDto {
  return {
    id: address.id,
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phoneNormalized,
    division: address.division,
    district: address.district,
    upazilaThana: address.upazilaThana,
    area: address.area,
    addressLine: address.addressLine,
    postalCode: address.postalCode,
    isDefault: address.isDefault,
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

export class CustomerService {
  constructor(private readonly prisma: PrismaClient) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });
    if (!user) {
      throw new HttpError(404, 'NOT_FOUND', 'Customer profile not found');
    }

    return {
      id: user.id,
      email: user.emailNormalized,
      phone: user.phoneNormalized,
      displayName: user.displayName,
      emailVerified: user.emailVerified,
      roles: user.roles.map(({ role }) => role.code),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const data: Prisma.UserUpdateInput = {};
    if (input.displayName !== undefined) {
      data.displayName = input.displayName;
    }
    if (input.phone !== undefined) {
      data.phoneNormalized = input.phone;
      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { firebaseUid: true },
      });
      data.phoneLookupKey = input.phone
        ? `phone:${input.phone}`
        : `firebase:${user.firebaseUid}`;
    }

    await this.prisma.user.update({ where: { id: userId }, data });
    return this.getProfile(userId);
  }

  async listAddresses(userId: string): Promise<AddressDto[]> {
    const addresses = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return addresses.map(toAddressDto);
  }

  async createAddress(
    userId: string,
    input: CreateAddressInput,
  ): Promise<AddressDto> {
    const address = await this.prisma.$transaction(async (transaction) => {
      if (input.isDefault) {
        // Serialize competing default-address assignments on the user document.
        await transaction.user.update({
          where: { id: userId },
          data: { updatedAt: new Date() },
        });
        await transaction.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return transaction.address.create({
        data: {
          userId,
          label: input.label ?? null,
          recipientName: input.recipientName,
          phoneNormalized: input.phone,
          division: input.division,
          district: input.district,
          upazilaThana: input.upazilaThana,
          area: input.area,
          addressLine: input.addressLine,
          postalCode: input.postalCode ?? null,
          isDefault: input.isDefault,
        },
      });
    });

    return toAddressDto(address);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    input: UpdateAddressInput,
  ): Promise<AddressDto> {
    return this.prisma.$transaction(async (transaction) => {
      const data: Prisma.AddressUpdateManyMutationInput = {};
      if (input.label !== undefined) data.label = input.label;
      if (input.recipientName !== undefined) {
        data.recipientName = input.recipientName;
      }
      if (input.phone !== undefined) data.phoneNormalized = input.phone;
      if (input.division !== undefined) data.division = input.division;
      if (input.district !== undefined) data.district = input.district;
      if (input.upazilaThana !== undefined) {
        data.upazilaThana = input.upazilaThana;
      }
      if (input.area !== undefined) data.area = input.area;
      if (input.addressLine !== undefined) data.addressLine = input.addressLine;
      if (input.postalCode !== undefined) data.postalCode = input.postalCode;
      if (input.isDefault !== undefined) data.isDefault = input.isDefault;

      if (input.isDefault) {
        // Serialize competing default-address assignments on the user document.
        await transaction.user.update({
          where: { id: userId },
          data: { updatedAt: new Date() },
        });
        await transaction.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const updated = await transaction.address.updateMany({
        where: { id: addressId, userId },
        data,
      });
      if (updated.count === 0) {
        throw new HttpError(404, 'NOT_FOUND', 'Address not found');
      }

      const address = await transaction.address.findUniqueOrThrow({
        where: { id: addressId },
      });
      return toAddressDto(address);
    });
  }

  async deleteAddress(userId: string, addressId: string): Promise<void> {
    const deleted = await this.prisma.address.deleteMany({
      where: { id: addressId, userId },
    });
    if (deleted.count === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Address not found');
    }
  }
}
