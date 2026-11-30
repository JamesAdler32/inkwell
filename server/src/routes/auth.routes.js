import { Router } from "express";
import { AuthService, EmailAlreadyRegisteredError, WeakPasswordError, InvalidCredentialsError } from "../services/auth.service.js";
import { ValidationError } from "../utils/validation.js";
import { registerRateLimiter, loginRateLimiter } from "../middleware/rate-limit.middleware.js";

const router = Router();

// Known, client-facing failures get their documented codes. Anything else is
// unexpected: it goes to the central error handler, which logs it and returns
// a generic message, so no internal detail reaches the client.

router.post("/auth/register", registerRateLimiter,async (req, res, next) => {
    try {
        const result = await AuthService.register(req.body);
        res.status(201).json(result);
    } catch (err) {
        if (err instanceof EmailAlreadyRegisteredError) {
            return res.status(400).json({ error: { code: "EMAIL_ALREADY_REGISTERED", message: "This email is already registered." } });
        }

        if (err instanceof WeakPasswordError) {
            return res.status(400).json({ error: { code: "WEAK_PASSWORD", message: "Password does not meet strength requirements." } });
        }

        if (err instanceof ValidationError) {
            return res.status(400).json({ error: { code: err.code || "VALIDATION_ERROR", message: err.message } });
        }

        next(err);
    }
});

router.post("/auth/login", loginRateLimiter,async (req, res, next) => {
    try {
        const result = await AuthService.login(req.body);
        res.status(200).json(result);
    } catch (err) {
        if (err instanceof InvalidCredentialsError) {
            return res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } });
        }

        if (err instanceof ValidationError) {
            return res.status(400).json({ error: { code: err.code || "VALIDATION_ERROR", message: err.message } });
        }

        next(err);
    }
});

export default router;
