import { logger } from "../lib/logger.js";

// A05/A09: internal error details (database messages, stack traces) never
// reach the client. They are logged with the shared structured logger, and
// the client gets a generic message. Only client errors explicitly marked
// `expose: true` (for example a malformed JSON body) keep their message.

export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

export function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    const isClientError = Number.isInteger(err.status) && err.status >= 400 && err.status < 500;

    if (!isClientError) {
        logger.error({ err, method: req.method, path: req.originalUrl }, "Unhandled request error");
        return res.status(500).json({
            error: { code: "INTERNAL_ERROR", message: GENERIC_ERROR_MESSAGE },
        });
    }

    res.status(err.status).json({
        error: {
            code: typeof err.code === "string" ? err.code : "BAD_REQUEST",
            message: err.expose === true ? err.message : GENERIC_ERROR_MESSAGE,
        },
    });
}
