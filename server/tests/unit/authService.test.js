const bcrypt = require('bcryptjs');
const { createAuthService, INVALID_CREDENTIALS } = require('../../src/services/authService');
const { createTokenService } = require('../../src/services/tokenService');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');

function setup() {
  const userRepository = new InMemoryRepository({ uniqueFields: ['email'] });
  const tokenService = createTokenService({ jwtSecret: 'unit-secret', jwtExpiresIn: '7d' });
  const authService = createAuthService({ userRepository, tokenService, bcryptRounds: 4 });
  return { userRepository, tokenService, authService };
}

const input = { name: '  Ada Lovelace ', email: ' Ada@Example.EDU ', password: 'analytical1' };

describe('authService.register (SSS-1)', () => {
  it('creates a user, normalises name/email and returns a valid token', async () => {
    const { authService, tokenService } = setup();
    const { user, token } = await authService.register(input);

    expect(user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.edu' });
    expect(tokenService.verify(token).userId).toBe(user.id);
  });

  it('stores a bcrypt hash, never the plain-text password', async () => {
    const { authService, userRepository } = setup();
    await authService.register(input);

    const stored = await userRepository.findOne({ email: 'ada@example.edu' });
    expect(stored.passwordHash).not.toBe(input.password);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare(input.password, stored.passwordHash)).toBe(true);
  });

  it('never returns passwordHash to callers', async () => {
    const { authService } = setup();
    const { user } = await authService.register(input);
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicate email regardless of case with 409', async () => {
    const { authService } = setup();
    await authService.register(input);

    await expect(
      authService.register({ ...input, email: 'ADA@example.edu' })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('authService.login (SSS-2)', () => {
  it('returns the user and a token for valid credentials', async () => {
    const { authService } = setup();
    await authService.register(input);

    const { user, token } = await authService.login({
      email: 'ada@example.edu',
      password: input.password,
    });
    expect(user.email).toBe('ada@example.edu');
    expect(typeof token).toBe('string');
  });

  it('uses the same generic error for wrong password and unknown email', async () => {
    const { authService } = setup();
    await authService.register(input);

    const wrongPassword = authService.login({ email: 'ada@example.edu', password: 'nope-nope' });
    const unknownEmail = authService.login({ email: 'ghost@example.edu', password: 'whatever1' });

    await expect(wrongPassword).rejects.toMatchObject({ statusCode: 401, message: INVALID_CREDENTIALS });
    await expect(unknownEmail).rejects.toMatchObject({ statusCode: 401, message: INVALID_CREDENTIALS });
  });
});

describe('tokenService', () => {
  it('rejects tampered or expired tokens with 401', () => {
    const tokenService = createTokenService({ jwtSecret: 'a', jwtExpiresIn: '7d' });
    const other = createTokenService({ jwtSecret: 'b', jwtExpiresIn: '7d' });

    expect(() => tokenService.verify(other.sign('123'))).toThrow(
      expect.objectContaining({ statusCode: 401 })
    );

    const expired = createTokenService({ jwtSecret: 'a', jwtExpiresIn: '-1s' }).sign('123');
    expect(() => tokenService.verify(expired)).toThrow(expect.objectContaining({ statusCode: 401 }));
  });

  it('requires a secret', () => {
    expect(() => createTokenService({ jwtSecret: '' })).toThrow('JWT secret is required');
  });
});
