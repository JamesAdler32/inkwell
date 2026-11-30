// Stored session for the signed-in user. The server derives the author from
// the bearer token, so the client never sends its own id.

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";
const AUTH_CHANGED_EVENT = "inkwell-auth-changed";

function notifyAuthChanged() {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

// Store a session after a successful login or registration.
export function signIn(token, user) {
    saveToken(token);
    saveUser(user);
    notifyAuthChanged();
}

// Clear the stored session. Used by Log out and by a 401 from the API.
export function signOut() {
    clearToken();
    clearUser();
    notifyAuthChanged();
}

// Subscribe to session changes in this tab (our own event) and in other
// tabs (the browser's storage event). Returns an unsubscribe function.
export function subscribeAuth(callback) {
    window.addEventListener(AUTH_CHANGED_EVENT, callback);
    window.addEventListener("storage", callback);
    return () => {
        window.removeEventListener(AUTH_CHANGED_EVENT, callback);
        window.removeEventListener("storage", callback);
    };
}

export function getUserSnapshot() {
    return localStorage.getItem(USER_KEY);
}

export function saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
}

export function saveUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
}

// Parse a stored user. A corrupted or non-object value is treated as "no
// user", so a bad localStorage entry cannot crash the page while rendering.
export function parseStoredUser(raw) {
    if (!raw) return null;
    try {
        const user = JSON.parse(raw);
        return user !== null && typeof user === "object" ? user : null;
    } catch {
        return null;
    }
}

export function getUser() {
    return parseStoredUser(localStorage.getItem(USER_KEY));
}

export function clearUser() {
    localStorage.removeItem(USER_KEY);
}
