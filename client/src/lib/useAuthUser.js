import { useMemo, useSyncExternalStore } from "react";
import { getToken, getUserSnapshot, parseStoredUser, subscribeAuth } from "./auth";

// Reads the stored session and re-renders when it changes (login, logout,
// or a change in another tab). Returns { isSignedIn, user }.
// A session needs both a token and a readable user: a corrupted user entry
// is treated as signed out, so the visitor can log in again to repair it.
export function useAuth() {
    const token = useSyncExternalStore(subscribeAuth, getToken);
    const rawUser = useSyncExternalStore(subscribeAuth, getUserSnapshot);
    const user = useMemo(() => parseStoredUser(rawUser), [rawUser]);

    return { isSignedIn: Boolean(token) && Boolean(user), user };
}
