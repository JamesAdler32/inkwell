import { describe, test, expect, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useAuth } from "./useAuthUser";
import { getUser, parseStoredUser } from "./auth";

beforeEach(() => {
    localStorage.clear();
});

describe("a corrupted stored session does not crash the app", () => {
    test("a non-JSON user entry renders as signed out instead of throwing", () => {
        localStorage.setItem("inkwell_access_token", "tok-123");
        localStorage.setItem("inkwell_user", "{not json");

        const { result } = renderHook(() => useAuth());

        expect(result.current.isSignedIn).toBe(false);
        expect(result.current.user).toBeNull();
    });

    test("a valid user with no token is signed out", () => {
        localStorage.setItem("inkwell_user", JSON.stringify({ id: "u1", displayName: "Alice" }));

        const { result } = renderHook(() => useAuth());

        expect(result.current.isSignedIn).toBe(false);
    });

    test("a token with no user entry is signed out", () => {
        localStorage.setItem("inkwell_access_token", "tok-123");

        const { result } = renderHook(() => useAuth());

        expect(result.current.isSignedIn).toBe(false);
    });

    test("a token and a valid user are signed in", () => {
        localStorage.setItem("inkwell_access_token", "tok-123");
        localStorage.setItem("inkwell_user", JSON.stringify({ id: "u1", displayName: "Alice" }));

        const { result } = renderHook(() => useAuth());

        expect(result.current.isSignedIn).toBe(true);
        expect(result.current.user).toEqual({ id: "u1", displayName: "Alice" });
    });
});

describe("parseStoredUser", () => {
    test.each([
        ["invalid JSON", "{not json"],
        ["a JSON null", "null"],
        ["a JSON number", "42"],
        ["a JSON string", '"Alice"'],
        ["an empty string", ""],
    ])("treats %s as no user", (_label, raw) => {
        expect(parseStoredUser(raw)).toBeNull();
    });

    test("getUser returns null, not a throw, for a corrupted entry", () => {
        localStorage.setItem("inkwell_user", "{not json");

        expect(() => getUser()).not.toThrow();
        expect(getUser()).toBeNull();
    });
});
