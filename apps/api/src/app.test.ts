import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { RoleCode } from '@nivara/database';
import { createApp } from './app.js';

const app = createApp('http://localhost:3000');

describe('API foundation', () => {
  it('returns a request-correlated health response', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok' },
      meta: { requestId: response.headers['x-request-id'] },
    });
  });

  it('returns a consistent error envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
    expect(response.body.meta.requestId).toBe(response.headers['x-request-id']);
  });

  it('rejects malformed JSON with a client error', async () => {
    const response = await request(app)
      .post('/api/v1/unknown')
      .set('content-type', 'application/json')
      .send('{"broken":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('requires authentication for customer profile routes', async () => {
    const response = await request(app).get('/api/v1/me');

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Authentication is required',
      },
    });
  });

  it('reports the API as unready when its database check fails', async () => {
    const appWithUnavailableDatabase = createApp('http://localhost:3000', {
      readinessCheck: async () => {
        throw new Error('database unavailable');
      },
    });

    const response = await request(appWithUnavailableDatabase).get('/readyz');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'not_ready' });
  });

  it('blocks customer roles from catalog administration', async () => {
    const customerApp = createApp('http://localhost:3000', {
      identityService: {
        authenticate: async () => ({
          id: 'customer-user-id',
          firebaseUid: 'firebase-customer-uid',
          emailNormalized: null,
          displayName: null,
          roles: [RoleCode.CUSTOMER],
        }),
      },
    });

    const response = await request(customerApp)
      .get('/api/v1/admin/products')
      .set('authorization', 'Bearer verified-token');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('validates public product-list filters before database access', async () => {
    const response = await request(app).get('/api/v1/products?page=0');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
