import { IUserRepository, UserRecord } from '../repositories/user.repository';
import { AuthResult, PublicUser } from '../types/auth.types';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { TokenService } from '../utils/jwt';
import { PasswordHasher } from '../utils/password';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    // Always enforce USER role for self-registration; never trust client-supplied roles.
    const createdUser = await this.userRepository.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    });

    return this.buildAuthResult(createdUser);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await this.passwordHasher.compare(
      input.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildAuthResult(user);
  }

  private buildAuthResult(user: UserRecord): AuthResult {
    const publicUser: PublicUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const token = this.tokenService.sign({
      userId: publicUser.id,
      email: publicUser.email,
      role: publicUser.role,
    });

    return { user: publicUser, token };
  }
}
