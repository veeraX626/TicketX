import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../types/auth.types';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import { JwtTokenService, TokenService } from '../utils/jwt';

let defaultTokenService: TokenService | null = null;

function getDefaultTokenService(): TokenService {
  if (!defaultTokenService) {
    defaultTokenService = new JwtTokenService();
  }
  return defaultTokenService;
}

export function createAuthenticateMiddleware(tokenService?: TokenService) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or malformed Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    try {
      const verifier = tokenService ?? getDefaultTokenService();
      req.user = verifier.verify(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const authenticate = createAuthenticateMiddleware();

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('You do not have permission to access this resource'));
      return;
    }

    next();
  };
}
