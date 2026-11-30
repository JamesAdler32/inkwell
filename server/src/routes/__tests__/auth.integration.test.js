import request from "supertest";
import { jest } from "@jest/globals";
import { app } from "../../app.js";
import { prisma } from "../../db/client.js";
import { resetDatabase } from "../../test-utils/fixtures.js";
import { UserRepository } from "../../repositories/user.repository.js";

beforeEach(async () => {
    await resetDatabase();
});

afterAll(async () => {
    await prisma.$disconnect();
});

test("full flow: register and log in (US-01)", async () => {
    const credentials = {
        email: "alice@example.com",
        displayName: "Alice",
        password: "correcthorse",
    };

    // Arrange + Act: register a real user
    const registerRes = await request(app)
        .post("/api/auth/register")
        .send(credentials);

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.user.displayName).toBe(credentials.displayName);
    expect(registerRes.body.user).not.toHaveProperty("email");
    expect(registerRes.body.user).not.toHaveProperty("passwordHash");
    expect(registerRes.body.accessToken).toBeTruthy();

    // Act: log in with the same credentials
    const loginRes = await request(app)
        .post("/api/auth/login")
        .send({
            email: credentials.email,
            password: credentials.password,
        });

    // Assert: login succeeds and returns the registered user's account
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.id).toBe(registerRes.body.user.id);
    expect(loginRes.body.accessToken).toBeTruthy();
    expect(loginRes.body.user).not.toHaveProperty("email");
    expect(loginRes.body.user).not.toHaveProperty("passwordHash");
});

test("login with a wrong password returns 401 INVALID_CREDENTIALS (no crash)", async () => {
    await request(app)
        .post("/api/auth/register")
        .send({ email: "alice@example.com", displayName: "Alice", password: "correcthorse" });

    const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "alice@example.com", password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
});

test("a database failure during registration returns a generic 500 with no internal detail", async () => {
    const spy = jest.spyOn(UserRepository, "findByEmail").mockRejectedValue(
        new Error("Can't reach database server at `localhost:5432/inkwell_dev`")
    );

    try {
        const res = await request(app)
            .post("/api/auth/register")
            .send({ email: "alice@example.com", displayName: "Alice", password: "correcthorse" });

        expect(res.status).toBe(500);
        expect(res.body.error.code).toBe("INTERNAL_ERROR");
        expect(res.body.error.message).toBe("Something went wrong. Please try again.");
        expect(res.text).not.toContain("inkwell_dev");
        expect(res.text).not.toContain("Can't reach");
    } finally {
        spy.mockRestore();
    }
});

test("registering with a 7-character password returns 400 WEAK_PASSWORD", async () => {
    const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "alice@example.com", displayName: "Alice", password: "1234567" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("WEAK_PASSWORD");
});
