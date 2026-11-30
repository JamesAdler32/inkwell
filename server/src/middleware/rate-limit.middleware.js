import rateLimit, { ipKeyGenerator } from "express-rate-limit";

// Example security requirement, now enforced in code:
// "the system shall reject login attempts after five consecutive
// failures from the same account within ten minutes."
//
// Only failed attempts count (skipSuccessfulRequests). A normal register or
// login never uses up the budget, so a user who registers, logs out and logs
// back in is not locked out by their own success.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = process.env.NODE_ENV === "test" ? 100 : 5;

const tooManyAttemptsBody = {
    error: { code: "TOO_MANY_ATTEMPTS", message: "Too many attempts. Try again later." },
};

export function createAuthRateLimiter({ max = MAX_FAILURES, windowMs = WINDOW_MS, keyGenerator } = {}) {
    const options = {
        windowMs,
        max,
        message: tooManyAttemptsBody,
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests: true,
    };

    if (keyGenerator) {
        options.keyGenerator = keyGenerator;
    }

    return rateLimit(options);
}

// Key for login: the account being attacked, not the client IP. Falls back to
// the IP when no email is sent, so an empty body still gets limited.
export function loginAccountKey(req) {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (email) {
        return `account:${email}`;
    }
    return `ip:${ipKeyGenerator(req.ip ?? "")}`;
}

// Registration is limited per client IP. Failed registrations count;
// successful ones do not.
export const registerRateLimiter = createAuthRateLimiter();

// Login is limited per account. Five failures on one email lock that email
// for ten minutes, without locking out other accounts on the same IP.
export const loginRateLimiter = createAuthRateLimiter({ keyGenerator: loginAccountKey });
