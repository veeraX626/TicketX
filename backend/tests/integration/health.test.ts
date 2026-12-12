import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma } from '../../src/config/prisma';

describe('Health Check Integration (PostgreSQL)', () => {
  const app = createApp();

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('GET /api/health returns 200 and confirms PostgreSQL connectivity', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      database: 'connected',
    });
  });
});
