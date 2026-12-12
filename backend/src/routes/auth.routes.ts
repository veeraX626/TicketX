import { Router } from 'express';
import { getPrismaClient } from '../config/prisma';
import { AuthController } from '../controllers/auth.controller';
import { authRateLimiter } from '../middleware/rateLimit.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { PrismaUserRepository } from '../repositories/user.repository';
import { AuthService } from '../services/auth.service';
import { JwtTokenService } from '../utils/jwt';
import { BcryptPasswordHasher } from '../utils/password';
import { loginSchema, registerSchema } from '../validators/auth.validator';

export function createAuthRouter(): Router {
  const router = Router();
  const prisma = getPrismaClient();
  const userRepository = new PrismaUserRepository(prisma);
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new JwtTokenService();
  const authService = new AuthService(userRepository, passwordHasher, tokenService);
  const authController = new AuthController(authService);

  router.post('/register', authRateLimiter, validateBody(registerSchema), authController.register);
  router.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);

  return router;
}
