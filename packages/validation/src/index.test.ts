import { describe, expect, it } from 'vitest';
import {
  apiEnvSchema,
  bangladeshPhoneSchema,
  createProductSchema,
  customerProfileSchema,
  mongoObjectIdSchema,
  parseEnv,
  productListQuerySchema,
  workerEnvSchema,
} from './index.js';

describe('environment configuration', () => {
  it('validates required API configuration and applies local defaults', () => {
    expect(
      parseEnv(apiEnvSchema, {
        MONGODB_URI: 'mongodb://localhost:27017/nivara?replicaSet=rs0',
        FIREBASE_PROJECT_ID: 'nivara-local',
      }),
    ).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      CORS_ORIGIN: 'http://localhost:3000',
      MONGODB_URI: 'mongodb://localhost:27017/nivara?replicaSet=rs0',
      FIREBASE_PROJECT_ID: 'nivara-local',
      WEB_APP_URL: 'http://localhost:3000',
      SSLCOMMERZ_MODE: 'sandbox',
      BKASH_API_BASE_URL:
        'https://tokenized.sandbox.bka.sh/v2/tokenized-checkout',
    });
  });

  it('rejects invalid ports instead of silently accepting them', () => {
    expect(() => parseEnv(workerEnvSchema, { PORT: '0' })).toThrow('PORT');
  });

  it('accepts MongoDB connection strings and rejects PostgreSQL URLs', () => {
    expect(() =>
      parseEnv(apiEnvSchema, {
        MONGODB_URI: 'postgresql://localhost/nivara',
        FIREBASE_PROJECT_ID: 'nivara-local',
      }),
    ).toThrow('MONGODB_URI');
  });

  it('validates MongoDB ObjectId values', () => {
    expect(mongoObjectIdSchema.parse('65a1b2c3d4e5f67890123456')).toBe(
      '65a1b2c3d4e5f67890123456',
    );
    expect(() =>
      mongoObjectIdSchema.parse('4bf9e132-b104-4c62-9ce9-5e935e061b2b'),
    ).toThrow();
  });

  it('normalizes Bangladesh mobile numbers to E.164', () => {
    expect(bangladeshPhoneSchema.parse('01712-345678')).toBe('+8801712345678');
    expect(bangladeshPhoneSchema.parse('+880 1712 345678')).toBe(
      '+8801712345678',
    );
    expect(() => bangladeshPhoneSchema.parse('01112-345678')).toThrow();
  });

  it('validates the persisted customer profile response', () => {
    const profile = customerProfileSchema.parse({
      id: '65a1b2c3d4e5f67890123456',
      email: 'customer@example.com',
      phone: '+8801712345678',
      displayName: 'Nivara Customer',
      emailVerified: true,
      roles: ['CUSTOMER'],
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-02T00:00:00.000Z',
    });

    expect(profile.displayName).toBe('Nivara Customer');
    expect(() =>
      customerProfileSchema.parse({
        ...profile,
        roles: ['UNKNOWN'],
      }),
    ).toThrow();
  });

  it('keeps catalog money in exact integer poisha', () => {
    const product = createProductSchema.parse({
      categoryId: '65a1b2c3d4e5f67890123456',
      name: 'Cotton co-ord set',
      slug: 'cotton-co-ord-set',
      description: 'A breathable cotton set.',
      variants: [
        {
          sku: 'NIV-CO-001',
          name: 'Default',
          pricePoisha: '320000',
        },
      ],
    });

    expect(product.variants[0]?.pricePoisha).toBe(320000n);
    expect(product.allowReadyStock).toBe(true);
  });

  it('rejects invalid price ranges in catalog filters', () => {
    expect(() =>
      productListQuerySchema.parse({
        minPrice: '500000',
        maxPrice: '100000',
      }),
    ).toThrow('minPrice must not be greater than maxPrice');
  });

  it('rejects product image URLs outside public Google Cloud Storage', () => {
    expect(() =>
      createProductSchema.parse({
        categoryId: '65a1b2c3d4e5f67890123456',
        name: 'Cotton co-ord set',
        slug: 'cotton-co-ord-set',
        description: 'A breathable cotton set.',
        variants: [
          {
            sku: 'NIV-CO-001',
            name: 'Default',
            pricePoisha: '320000',
          },
        ],
        images: [
          {
            imageUrl: 'https://example.com/image.jpg',
            altText: 'Co-ord set',
          },
        ],
      }),
    ).toThrow('Google Cloud Storage');
  });
});
