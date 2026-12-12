import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma';
import { authenticate, requireRole } from '../../src/middleware/auth.middleware';
import { errorHandler } from '../../src/middleware/error.middleware';
import { hashPassword } from '../../src/utils/password';
import { resetDatabase } from '../helpers/db';

describe('Authentication & RBAC Integration (PostgreSQL)', () => {
  const app = createApp();

  // Mount ephemeral protected routes on a dedicated test app instance to test auth & RBAC middleware directly
  const protectedTestApp = express();
  protectedTestApp.use(express.json());
  protectedTestApp.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  protectedTestApp.get('/admin-only', authenticate, requireRole('ADMIN'), (req, res) => {
    res.status(200).json({ ok: true, role: req.user?.role });
  });
  protectedTestApp.use(errorHandler);

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectPrisma();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes password in PostgreSQL, ignores client-supplied role, and returns JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Veera Tester',
        email: 'Veera@Example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({
        name: 'Veera Tester',
        email: 'veera@example.com',
        role: 'USER',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(typeof res.body.token).toBe('string');

      const prisma = getPrismaClient();
      const dbUser = await prisma.user.findUnique({ where: { email: 'veera@example.com' } });
      expect(dbUser).not.toBeNull();
      expect(dbUser?.role).toBe('USER');
      expect(dbUser?.passwordHash).not.toBe('Password123!');
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects invalid email and weak password with 400 Validation Error', async () => {
      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Valid Name',
        email: 'not-an-email',
        password: 'Password123!',
      });
      expect(badEmail.status).toBe(400);
      expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

      const weakPass = await request(app).post('/api/auth/register').send({
        name: 'Valid Name',
        email: 'valid@example.com',
        password: '123',
      });
      expect(weakPass.status).toBe(400);
      expect(weakPass.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user with valid credentials and rejects incorrect password', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email: 'login@example.com',
        password: 'Password123!',
      });

      const okRes = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'Password123!',
      });
      expect(okRes.status).toBe(200);
      expect(okRes.body.user.email).toBe('login@example.com');
      expect(typeof okRes.body.token).toBe('string');

      const badRes = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'WrongPassword!',
      });
      expect(badRes.status).toBe(401);
      expect(badRes.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('JWT Authentication & Role-Based Access Control Middleware', () => {
    it('rejects missing or invalid JWT with 401 and blocks USER from ADMIN route with 403', async () => {
      const noToken = await request(protectedTestApp).get('/protected');
      expect(noToken.status).toBe(401);

      const badToken = await request(protectedTestApp)
        .get('/protected')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);

      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Regular User',
        email: 'user@example.com',
        password: 'Password123!',
      });
      const userToken = registerRes.body.token;

      const userAllowed = await request(protectedTestApp)
        .get('/protected')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userAllowed.status).toBe(200);
      expect(userAllowed.body.user.role).toBe('USER');

      const userForbidden = await request(protectedTestApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userForbidden.status).toBe(403);

      // Seed an ADMIN directly in DB and verify ADMIN login + access
      const prisma = getPrismaClient();
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash: await hashPassword('AdminPass123!'),
          role: 'ADMIN',
        },
      });

      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });
      expect(adminLogin.status).toBe(200);
      expect(adminLogin.body.user.role).toBe('ADMIN');

      const adminAllowed = await request(protectedTestApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminLogin.body.token}`);
      expect(adminAllowed.status).toBe(200);
      expect(adminAllowed.body.role).toBe('ADMIN');
    });
  });
});
