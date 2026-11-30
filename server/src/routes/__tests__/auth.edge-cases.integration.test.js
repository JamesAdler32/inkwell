// Edge cases on the real auth routes: a duplicate email, and the login
// lockout after repeated failures on one account.

import request from "supertest";
import { app } from "../../app.js";
import { prisma } from "../../db/client.js";
import { resetDatabase, createTestUser } from "../../test-utils/fixtures.js";

beforeEach(async () => {
    await resetDatabase();
});

afterAll(async () => {
    await prisma.$disconnect();
});

test("registering an email that already exists returns 400 EMAIL_ALREADY_REGISTERED and creates no second account", async () => {
    const credentials = { email: "dup@example.com", displayName: "First", password: "correcthorse" };

    const first = await request(app).post("/api/auth/register").send(credentials);
    expect(first.status).toBe(201);

    const second = await request(app)
        .post("/api/auth/register")
        .send({ ...credentials, displayName: "Second" });

    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe("EMAIL_ALREADY_REGISTERED");
    expect(await prisma.user.count({ where: { email: credentials.email } })).toBe(1);
});

test("after the failure limit on one account, that account is locked with 429 while another account still works", async () => {
    const victim = await createTestUser({ email: "lockout-victim@example.com" });
    const bystander = await createTestUser({ email: "lockout-bystander@example.com" });

    // The test environment allows 100 failures per account (see
    // rate-limit.middleware.js), so the 101st wrong attempt is the one refused.
    const TEST_ENV_FAILURE_LIMIT = 100;
    let firstBlocked = null;

    for (let attempt = 1; attempt <= TEST_ENV_FAILURE_LIMIT + 1; attempt++) {
        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: victim.email, password: "wrong-password" });

        if (res.status === 429) {
            firstBlocked = attempt;
            expect(res.body.error.code).toBe("TOO_MANY_ATTEMPTS");
            break;
        }
        expect(res.status).toBe(401);
    }

    expect(firstBlocked).toBe(TEST_ENV_FAILURE_LIMIT + 1);

    // Even the correct password is refused while the account is locked.
    const locked = await request(app)
        .post("/api/auth/login")
        .send({ email: victim.email, password: "correcthorse" });
    expect(locked.status).toBe(429);

    // A different account from the same client is not affected.
    const other = await request(app)
        .post("/api/auth/login")
        .send({ email: bystander.email, password: "correcthorse" });
    expect(other.status).toBe(200);
}, 30000);
