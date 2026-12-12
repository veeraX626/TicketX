import jwt, { SignOptions } from 'jsonwebtoken';
import { getEnv } from '../config/env';
import { AuthTokenPayload } from '../types/auth.types';
import { UnauthorizedError } from './errors';

export interface TokenService {
  sign(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
}

export class JwtTokenService implements TokenService {
  private readonly secret: string;
  private readonly expiresIn: string;

  constructor(secret?: string, expiresIn?: string) {
    const env = getEnv();
    this.secret = secret ?? env.JWT_SECRET;
    this.expiresIn = expiresIn ?? env.JWT_EXPIRES_IN;
  }

  sign(payload: AuthTokenPayload): string {
    const options: SignOptions = {
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    };
    return jwt.sign(payload, this.secret, options);
  }

  verify(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret) as jwt.JwtPayload;
      if (!decoded.userId || !decoded.email || !decoded.role) {
        throw new UnauthorizedError('Invalid authentication token payload');
      }
      return {
        userId: String(decoded.userId),
        email: String(decoded.email),
        role: decoded.role === 'ADMIN' ? 'ADMIN' : 'USER',
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }
}
