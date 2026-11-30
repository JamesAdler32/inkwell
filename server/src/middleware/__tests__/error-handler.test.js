// Unexpected errors must never reach the client with their internal text.
// They are logged with the shared logger, and the client gets a generic message.

import { jest } from "@jest/globals";

const mockLogger = { error: jest.fn(), warn: jest.fn(), info: jest.fn() };

jest.unstable_mockModule("../../lib/logger.js", () => ({
    logger: mockLogger,
}));

const { errorHandler } = await import("../error-handler.js");

function fakeResponse() {
    const res = { headersSent: false };
    res.status = jest.fn(() => res);
    res.json = jest.fn(() => res);
    return res;
}

const req = { method: "POST", originalUrl: "/api/auth/register" };

beforeEach(() => {
    jest.clearAllMocks();
});

test("an unexpected error is logged and the client gets only a generic message", () => {
    const err = new Error("Can't reach database server at `localhost:5432/inkwell_dev`");
    const res = fakeResponse();

    errorHandler(err, req, res, jest.fn());

    expect(mockLogger.error).toHaveBeenCalledWith(
        expect.objectContaining({ err }),
        expect.any(String)
    );
    expect(res.status).toHaveBeenCalledWith(500);

    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("Something went wrong. Please try again.");
    expect(JSON.stringify(body)).not.toContain("inkwell_dev");
});

test("an error with an internal status code is still reported as a generic 500", () => {
    const err = Object.assign(new Error("leaky internal detail"), { status: 503 });
    const res = fakeResponse();

    errorHandler(err, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json.mock.calls[0][0].error.message).not.toContain("leaky");
});

test("a client error marked as safe to expose keeps its message", () => {
    const err = Object.assign(new Error("Request body is not valid JSON."), { status: 400, expose: true });
    const res = fakeResponse();

    errorHandler(err, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error.message).toBe("Request body is not valid JSON.");
    expect(mockLogger.error).not.toHaveBeenCalled();
});
