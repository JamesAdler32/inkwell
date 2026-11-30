// Tokens are readable by anyone who holds them (the payload is base64, not
// encrypted), so they must carry only the user id, never the email.

import jwt from "jsonwebtoken";
import { TokenService } from "../token.service.js";

const user = { id: "u1", email: "alice@example.com", displayName: "Alice" };

test("the access token payload contains the user id and no email", () => {
    const { accessToken } = TokenService.issueTokens(user);
    const payload = jwt.decode(accessToken);

    expect(payload.sub).toBe("u1");
    expect(payload).not.toHaveProperty("email");
    expect(JSON.stringify(payload)).not.toContain("alice@example.com");
});

test("the refresh token payload contains no email either", () => {
    const { refreshToken } = TokenService.issueTokens(user);
    const payload = jwt.decode(refreshToken);

    expect(payload.sub).toBe("u1");
    expect(payload).not.toHaveProperty("email");
});

test("a verified access token still identifies the user by id", () => {
    const { accessToken } = TokenService.issueTokens(user);
    const payload = TokenService.verifyAccessToken(accessToken);

    expect(payload.sub).toBe("u1");
});
