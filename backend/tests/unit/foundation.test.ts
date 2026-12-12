import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../src/utils/errors';
import { errorHandler, notFoundHandler } from '../../src/middleware/error.middleware';
import { validateBody, validateParams, validateQuery } from '../../src/middleware/validate.middleware';

describe('Backend Foundation — Errors & Validation Middleware', () => {
  it('creates AppError subclasses with expected HTTP status codes and codes', () => {
    expect(new BadRequestError('Invalid input')).toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid input',
    });
    expect(new UnauthorizedError()).toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
    expect(new ForbiddenError()).toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });
    expect(new NotFoundError('Event not found')).toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Event not found',
    });
    expect(new ConflictError('Duplicate code')).toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
      message: 'Duplicate code',
    });
  });

  it('validates body, query, and params and returns structured 400 errors on invalid input', async () => {
    const app = express();
    app.use(express.json());

    const bodySchema = z.object({ tickets: z.number().int().min(1) });
    const querySchema = z.object({ minPrice: z.coerce.number().min(0).optional() });
    const paramsSchema = z.object({ id: z.string().uuid() });

    app.post(
      '/test/:id',
      validateParams(paramsSchema),
      validateQuery(querySchema),
      validateBody(bodySchema),
      (req, res) => {
        res.status(200).json({ params: req.params, query: req.query, body: req.body });
      },
    );
    app.use(errorHandler);

    const badUuidRes = await request(app)
      .post('/test/not-a-uuid')
      .send({ tickets: 2 });
    expect(badUuidRes.status).toBe(400);
    expect(badUuidRes.body.error.code).toBe('VALIDATION_ERROR');

    const badBodyRes = await request(app)
      .post('/test/550e8400-e29b-41d4-a716-446655440000')
      .send({ tickets: 0 });
    expect(badBodyRes.status).toBe(400);
    expect(badBodyRes.body.error.details.length).toBeGreaterThan(0);

    const okRes = await request(app)
      .post('/test/550e8400-e29b-41d4-a716-446655440000?minPrice=10')
      .send({ tickets: 3 });
    expect(okRes.status).toBe(200);
    expect(okRes.body.body.tickets).toBe(3);
  });

  it('handles AppError, Prisma unique constraint (P2002), malformed JSON, unknown routes, and unexpected errors safely', async () => {
    const app = express();
    app.use(express.json());

    app.get('/conflict', () => {
      throw new ConflictError('Event code already exists');
    });
    app.get('/prisma-unique', () => {
      const err = new Error('Unique constraint failed') as Error & { code: string };
      err.code = 'P2002';
      throw err;
    });
    app.get('/crash', () => {
      throw new Error('Sensitive database connection string');
    });
    app.post('/echo', (req, res) => {
      res.json(req.body);
    });

    app.use(notFoundHandler);
    app.use(errorHandler);

    const conflictRes = await request(app).get('/conflict');
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.message).toBe('Event code already exists');

    const p2002Res = await request(app).get('/prisma-unique');
    expect(p2002Res.status).toBe(409);

    const malformedJsonRes = await request(app)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(malformedJsonRes.status).toBe(400);
    expect(malformedJsonRes.body.error.code).toBe('INVALID_JSON');

    const notFoundRes = await request(app).get('/does-not-exist');
    expect(notFoundRes.status).toBe(404);

    const origEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const crashRes = await request(app).get('/crash');
    expect(crashRes.status).toBe(500);
    expect(crashRes.body.error.message).toBe('Internal server error');
    consoleSpy.mockRestore();
    process.env.NODE_ENV = origEnv;
  });
});
