// The auth limiter counts only failed attempts, and login is limited per
// account. Regressing either of these locks out normal users (the e2e suite
// hit this when every successful register and login counted toward one IP).

import express from "express";
import request from "supertest";
import { createAuthRateLimiter, loginAccountKey } from "../rate-limit.middleware.js";

// A stand-in for the auth route: "right" succeeds, anything else fails with 401.
function appWith(limiter) {
    const app = express();
    app.use(express.json());
    app.post("/login", limiter, (req, res) => {
        if (req.body.password === "right") {
            return res.status(200).json({ ok: true });
        }
        return res.status(401).json({ error: { code: "INVALID_CREDENTIALS" } });
    });
    return app;
}

const TEN_MINUTES = 10 * 60 * 1000;

test("successful requests do not use up the attempt budget", async () => {
    const app = appWith(createAuthRateLimiter({ max: 2, windowMs: TEN_MINUTES }));

    for (let i = 0; i < 5; i++) {
        const res = await request(app).post("/login").send({ email: "a@example.com", password: "right" });
        expect(res.status).toBe(200);
    }
});

test("the third consecutive failure is refused with TOO_MANY_ATTEMPTS", async () => {
    const app = appWith(createAuthRateLimiter({ max: 2, windowMs: TEN_MINUTES }));
    const body = { email: "a@example.com", password: "wrong" };

    expect((await request(app).post("/login").send(body)).status).toBe(401);
    expect((await request(app).post("/login").send(body)).status).toBe(401);

    const blocked = await request(app).post("/login").send(body);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");
});

test("a success does not reset or extend the count of failures before it", async () => {
    const app = appWith(createAuthRateLimiter({ max: 2, windowMs: TEN_MINUTES }));

    expect((await request(app).post("/login").send({ password: "wrong" })).status).toBe(401);
    expect((await request(app).post("/login").send({ password: "right" })).status).toBe(200);
    expect((await request(app).post("/login").send({ password: "wrong" })).status).toBe(401);

    // Two failures so far, so the next one is refused.
    expect((await request(app).post("/login").send({ password: "wrong" })).status).toBe(429);
});

test("login keyed by account: one email being locked does not lock another", async () => {
    const app = appWith(createAuthRateLimiter({ max: 2, windowMs: TEN_MINUTES, keyGenerator: loginAccountKey }));

    await request(app).post("/login").send({ email: "victim@example.com", password: "wrong" });
    await request(app).post("/login").send({ email: "victim@example.com", password: "wrong" });
    expect((await request(app).post("/login").send({ email: "victim@example.com", password: "wrong" })).status).toBe(429);

    const other = await request(app).post("/login").send({ email: "other@example.com", password: "wrong" });
    expect(other.status).toBe(401);
});

test("login keyed by account: letter case and spaces around the email do not get extra attempts", async () => {
    const app = appWith(createAuthRateLimiter({ max: 2, windowMs: TEN_MINUTES, keyGenerator: loginAccountKey }));

    await request(app).post("/login").send({ email: "Victim@Example.com", password: "wrong" });
    await request(app).post("/login").send({ email: " victim@example.com ", password: "wrong" });

    expect((await request(app).post("/login").send({ email: "VICTIM@example.com", password: "wrong" })).status).toBe(429);
});

test("loginAccountKey falls back to the client IP when no email is sent", () => {
    const req = { body: {}, ip: "203.0.113.7" };
    expect(loginAccountKey(req)).toBe("ip:203.0.113.7");
    expect(loginAccountKey({ body: { email: "   " }, ip: "203.0.113.7" })).toBe("ip:203.0.113.7");
});

test("loginAccountKey uses the normalized email when one is sent", () => {
    expect(loginAccountKey({ body: { email: "  Alice@Example.com " }, ip: "203.0.113.7" })).toBe("account:alice@example.com");
});
