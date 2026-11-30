import { describe, test, expect, beforeEach, vi } from "vitest";
import { signIn, signOut, getToken, getUser, subscribeAuth } from "./auth";

beforeEach(() => {
    localStorage.clear();
});

describe("signIn / signOut", () => {
    test("signIn stores the token and user", () => {
        signIn("tok-123", { id: "u1", displayName: "Alice" });

        expect(getToken()).toBe("tok-123");
        expect(getUser()).toEqual({ id: "u1", displayName: "Alice" });
    });

    test("signOut clears both the token and the user", () => {
        signIn("tok-123", { id: "u1", displayName: "Alice" });

        signOut();

        expect(getToken()).toBeNull();
        expect(getUser()).toBeNull();
    });

    test("both notify subscribers in this tab", () => {
        const listener = vi.fn();
        const unsubscribe = subscribeAuth(listener);

        signIn("tok-123", { id: "u1", displayName: "Alice" });
        signOut();
        unsubscribe();
        signIn("tok-456", { id: "u2", displayName: "Bob" });

        expect(listener).toHaveBeenCalledTimes(2);
    });
});
