// requireAuth attaches only the id to req.user. Nothing downstream needs
// the email, and keeping it out means it never reaches a handler by accident.

import { jest } from "@jest/globals";
import { TokenService } from "../../services/token.service.js";
import { requireAuth } from "../auth.middleware.js";

function fakeResponse() {
    const res = {};
    res.status = jest.fn(() => res);
    res.json = jest.fn(() => res);
    return res;
}

test("a valid token sets req.user to the id only", () => {
    const { accessToken } = TokenService.issueTokens({ id: "u1", email: "alice@example.com" });
    const req = { headers: { authorization: `Bearer ${accessToken}` } };
    const next = jest.fn();

    requireAuth(req, fakeResponse(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toEqual({ id: "u1" });
});

test("a missing bearer token is refused with 401", () => {
    const req = { headers: {} };
    const res = fakeResponse();
    const next = jest.fn();

    requireAuth(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
});
