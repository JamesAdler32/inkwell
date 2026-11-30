// An expired access token must not publish anything. The client turns this
// 401 into a sign-out, so the server side has to refuse it cleanly.

import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../../app.js";
import { prisma } from "../../db/client.js";
import { resetDatabase, createTestUser } from "../../test-utils/fixtures.js";

// Same secret and fallback as TokenService, so the token is well-formed and
// fails only because it has expired.
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || "dev-access-secret";

beforeEach(async () => {
    await resetDatabase();
});

afterAll(async () => {
    await prisma.$disconnect();
});

test("publishing with an expired token returns 401 and stores no post", async () => {
    const author = await createTestUser();
    const expired = jwt.sign(
        { sub: author.id, email: author.email, exp: Math.floor(Date.now() / 1000) - 60 },
        ACCESS_TOKEN_SECRET
    );

    const res = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${expired}`)
        .send({ title: "Should not publish", body: "Expired." });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
    expect(await prisma.post.count()).toBe(0);
});
