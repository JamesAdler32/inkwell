// Section 4.6: AuthService is tested in isolation using hand-written
// test doubles for its dependencies, not the real database or a real
// TokenService — this test verifies ONLY AuthService's own logic.

import { jest } from "@jest/globals";

const mockUserRepository = {
    findByEmail: jest.fn(),
    create: jest.fn(),
};

const mockTokenService = {
    issueTokens: jest.fn(() => ({
        accessToken: "fake-access", refreshToken: "fake-refresh"
    })),
};

jest.unstable_mockModule("../../repositories/user.repository.js", () => ({
    UserRepository: mockUserRepository,
}));

jest.unstable_mockModule("../token.service.js", () => ({
    TokenService: mockTokenService,
}));

const mockLogger = { warn: jest.fn(), info: jest.fn(), error: jest.fn() };

jest.unstable_mockModule("../../lib/logger.js", () => ({
    logger: mockLogger,
}));

const { AuthService, EmailAlreadyRegisteredError, WeakPasswordError, InvalidCredentialsError, ValidationError }
    = await import("../auth.service.js");

const { default: bcrypt } = await import("bcrypt");

beforeEach(() => {
    jest.clearAllMocks();
});

describe("AuthService.register", () => {
    test("creates a user and issues tokens for valid input (row 1)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);
        mockUserRepository.create.mockResolvedValue({ id: "u1", email: "a@x.com" });

        const result = await AuthService.register({
            email: "a@x.com",
            displayName: "Alice",
            password: "correcthorse",
        });
        expect(result.user.id).toBe("u1");
        expect(result.accessToken).toBe("fake-access");
    });

    test("rejects an already-registered email (row 2)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue({ id: "existing" });

        await expect(
            AuthService.register({ email: "a@x.com", displayName: "Alice", password: "correcthorse" })
        ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
    });

    test("rejects a 7-character password (row 3, boundary)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);

        await expect(
            AuthService.register({ email: "a@x.com", displayName: "Alice", password: "1234567" })
        ).rejects.toBeInstanceOf(WeakPasswordError);
    });

    test("accepts an 8-character password (row 4, boundary)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);
        mockUserRepository.create.mockResolvedValue({ id: "u1" });

        await expect(
            AuthService.register({ email: "a@x.com", displayName: "Alice", password: "12345678" })
        ).resolves.toBeDefined();
    });

    test("rejects a missing email (row 5, white-box branch)", async () => {
        await expect(
            AuthService.register({
                email: "", displayName: "Alice",
                password: "correcthorse"
            })
        ).rejects.toBeInstanceOf(ValidationError);
    });

    test("converts a unique-constraint violation (P2002) into EmailAlreadyRegisteredError (row 6, white-box branch)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);
        mockUserRepository.create.mockRejectedValue(
            Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
        );

        await expect(
            AuthService.register({ email: "a@x.com", displayName: "Alice", password: "correcthorse" })
        ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
    });

    test("lets other database failures through unchanged, instead of reporting a taken email (row 6b)", async () => {
        const dbDown = new Error("Can't reach database server");
        mockUserRepository.findByEmail.mockResolvedValue(null);
        mockUserRepository.create.mockRejectedValue(dbDown);

        const err = await AuthService.register({
            email: "a@x.com", displayName: "Alice", password: "correcthorse",
        }).catch((e) => e);

        expect(err).toBe(dbDown);
        expect(err).not.toBeInstanceOf(EmailAlreadyRegisteredError);
    });

    test("returns only the public user fields, never email or passwordHash (row 7, A01/A02)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);
        mockUserRepository.create.mockResolvedValue({
            id: "u1", email: "a@x.com", displayName: "Alice", passwordHash: "hash",
        });

        const result = await AuthService.register({
            email: "a@x.com", displayName: "Alice", password: "correcthorse",
        });

        expect(result.user).toEqual({ id: "u1", displayName: "Alice" });
        expect(result.user).not.toHaveProperty("passwordHash");
        expect(result.user).not.toHaveProperty("email");
    });

    test("issues tokens from the full user row, so the JWT still carries the email", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);
        mockUserRepository.create.mockResolvedValue({
            id: "u1", email: "a@x.com", displayName: "Alice", passwordHash: "hash",
        });

        await AuthService.register({
            email: "a@x.com", displayName: "Alice", password: "correcthorse",
        });

        expect(mockTokenService.issueTokens).toHaveBeenCalledWith(
            expect.objectContaining({ id: "u1", email: "a@x.com" })
        );
    });
});

describe("AuthService.login", () => {
    let passwordHash;

    beforeAll(async () => {
        passwordHash = await bcrypt.hash("correcthorse", 4);
    });

    test("returns only the public user fields on success (row 8, A02)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue({
            id: "u1", email: "a@x.com", displayName: "Alice", passwordHash,
        });

        const result = await AuthService.login({ email: "a@x.com", password: "correcthorse" });

        expect(result.user).toEqual({ id: "u1", displayName: "Alice" });
        expect(result.user).not.toHaveProperty("passwordHash");
        expect(result.user).not.toHaveProperty("email");
        expect(result.accessToken).toBe("fake-access");
    });

    test("rejects a wrong password with InvalidCredentialsError and logs the attempt (row 9)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue({
            id: "u1", email: "a@x.com", displayName: "Alice", passwordHash,
        });

        await expect(
            AuthService.login({ email: "a@x.com", password: "wrong-password" })
        ).rejects.toBeInstanceOf(InvalidCredentialsError);

        expect(mockLogger.warn).toHaveBeenCalledWith(
            { event: "auth.login.failed", email: "a@x.com" },
            "Failed login attempt"
        );
    });

    test("rejects a missing password with ValidationError before touching the database (row 11)", async () => {
        await expect(
            AuthService.login({ email: "a@x.com", password: "" })
        ).rejects.toBeInstanceOf(ValidationError);

        expect(mockUserRepository.findByEmail).not.toHaveBeenCalled();
    });

    test("rejects an unknown email with InvalidCredentialsError (row 10)", async () => {
        mockUserRepository.findByEmail.mockResolvedValue(null);

        await expect(
            AuthService.login({ email: "nobody@x.com", password: "correcthorse" })
        ).rejects.toBeInstanceOf(InvalidCredentialsError);
    });
});