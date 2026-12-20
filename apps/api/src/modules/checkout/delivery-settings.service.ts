import { PrismaClient } from '@nivara/database';
import {
  type DeliverySettings,
  deliverySettingsSchema,
} from '@nivara/validation';

const STORE_SETTINGS_KEY = 'store';
const DEFAULT_DELIVERY_SETTINGS: DeliverySettings = {
  insideDhakaDeliveryFeePoisha: '8000',
  outsideDhakaDeliveryFeePoisha: '12000',
};

function toDeliverySettings(settings: {
  insideDhakaDeliveryFeePoisha: bigint;
  outsideDhakaDeliveryFeePoisha: bigint;
}): DeliverySettings {
  return deliverySettingsSchema.parse({
    insideDhakaDeliveryFeePoisha:
      settings.insideDhakaDeliveryFeePoisha.toString(),
    outsideDhakaDeliveryFeePoisha:
      settings.outsideDhakaDeliveryFeePoisha.toString(),
  });
}

export class DeliverySettingsService {
  constructor(private readonly prisma: PrismaClient) {}

  async get(): Promise<DeliverySettings> {
    const settings = await this.prisma.storeSetting.upsert({
      where: { key: STORE_SETTINGS_KEY },
      update: {},
      create: {
        key: STORE_SETTINGS_KEY,
        insideDhakaDeliveryFeePoisha: BigInt(
          DEFAULT_DELIVERY_SETTINGS.insideDhakaDeliveryFeePoisha,
        ),
        outsideDhakaDeliveryFeePoisha: BigInt(
          DEFAULT_DELIVERY_SETTINGS.outsideDhakaDeliveryFeePoisha,
        ),
      },
    });
    return toDeliverySettings(settings);
  }

  async update(input: DeliverySettings): Promise<DeliverySettings> {
    const settings = await this.prisma.storeSetting.upsert({
      where: { key: STORE_SETTINGS_KEY },
      update: {
        insideDhakaDeliveryFeePoisha: BigInt(
          input.insideDhakaDeliveryFeePoisha,
        ),
        outsideDhakaDeliveryFeePoisha: BigInt(
          input.outsideDhakaDeliveryFeePoisha,
        ),
      },
      create: {
        key: STORE_SETTINGS_KEY,
        insideDhakaDeliveryFeePoisha: BigInt(
          input.insideDhakaDeliveryFeePoisha,
        ),
        outsideDhakaDeliveryFeePoisha: BigInt(
          input.outsideDhakaDeliveryFeePoisha,
        ),
      },
    });
    return toDeliverySettings(settings);
  }
}
