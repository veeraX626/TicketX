import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../src/services/auth.service';
import { IUserRepository, UserRecord } from '../../src/repositories/user.repository';
import { PasswordHasher } from '../../src/utils/password';
import { TokenService } from '../../src/utils/jwt';
import { ConflictError, UnauthorizedError } from '../../src/utils/errors';

function createMocks() {
  const users: UserRecord[] = [];

  const userRepository: IUserRepository = {
    findByEmail: vi.fn(async (email: string) => users.find((u) => u.email === email) ?? null),
    findById: vi.fn(async (id: string) => users.find((u) => u.id === id) ?? null),
    create: vi.fn(async (data) => {
      const record: UserRecord = {
        id: `user-${users.length + 1}`,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role ?? 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      users.push(record);
      return record;
    }),
  };

  const passwordHasher: PasswordHasher = {
    hash: vi.fn(async (plain: string) => `hashed:${plain}`),
    compare: vi.fn(async (plain: string, hashed: string) => hashed === `hashed:${plain}`),
  };

  const tokenService: TokenService = {
    sign: vi.fn((payload) => `jwt:${payload.userId}:${payload.role}`),
    verify: vi.fn(),
  };

  return { userRepository, passwordHasher, tokenService, users };
}

describe('AuthService Unit Tests', () => {
  it('registers a new user with USER role, hashes password, and returns token without passwordHash', async () => {
    const { userRepository, passwordHasher, tokenService } = createMocks();
    const authService = new AuthService(userRepository, passwordHasher, tokenService);

    const result = await authService.register({
      name: 'Alice',
      email: 'Alice@Example.com',
      password: 'StrongPassword123!',
    });

    expect(passwordHasher.hash).toHaveBeenCalledWith('StrongPassword123!');
    expect(userRepository.create).toHaveBeenCalledWith({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: 'hashed:StrongPassword123!',
      role: 'USER',
    });
    expect(result.user).toEqual({
      id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
    expect(result.token).toBe('jwt:user-1:USER');
  });

  it('rejects duplicate email registration with ConflictError', async () => {
    const { userRepository, passwordHasher, tokenService } = createMocks();
    const authService = new AuthService(userRepository, passwordHasher, tokenService);

    await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    await expect(
      authService.register({
        name: 'Alice 2',
        email: 'ALICE@example.com',
        password: 'AnotherPassword123!',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('logs in valid user and rejects wrong password or unknown email with UnauthorizedError', async () => {
    const { userRepository, passwordHasher, tokenService } = createMocks();
    const authService = new AuthService(userRepository, passwordHasher, tokenService);

    await authService.register({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'SecretPass123!',
    });

    const loginRes = await authService.login({
      email: 'BOB@example.com',
      password: 'SecretPass123!',
    });
    expect(loginRes.token).toBe('jwt:user-1:USER');
    expect(loginRes.user.email).toBe('bob@example.com');

    await expect(
      authService.login({ email: 'bob@example.com', password: 'WrongPassword!' }),
    ).rejects.toBeInstanceOf(UnauthorizedError);

    await expect(
      authService.login({ email: 'nobody@example.com', password: 'SecretPass123!' }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
