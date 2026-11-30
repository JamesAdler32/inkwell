// Component integration test: renders RegisterForm inside a real router,
// simulates typing and submitting, and mocks only the network boundary.

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { RegisterForm } from "../RegisterForm";

function renderAt(path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/register" element={<RegisterForm />} />
                <Route path="/" element={<p>Feed page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

async function fillForm({ displayName, email, password }) {
    await userEvent.type(screen.getByLabelText(/display name/i), displayName);
    await userEvent.type(screen.getByLabelText(/email/i), email);
    await userEvent.type(screen.getByLabelText(/password/i), password);
}

beforeEach(() => {
    localStorage.clear();
    globalThis.fetch = vi.fn();
});

test("registers, stores the session and goes to the feed", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
            accessToken: "tok-new",
            refreshToken: "ref-new",
            user: { id: "u1", displayName: "Alice" },
        }),
    });

    renderAt("/register");
    await fillForm({ displayName: "Alice", email: "alice@example.com", password: "correcthorse" });
    await userEvent.click(screen.getByRole("button", { name: /register/i }));

    expect(await screen.findByText("Feed page")).toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/auth/register",
        expect.objectContaining({
            method: "POST",
            body: JSON.stringify({
                displayName: "Alice",
                email: "alice@example.com",
                password: "correcthorse",
            }),
        })
    );
    expect(localStorage.getItem("inkwell_access_token")).toBe("tok-new");
    expect(JSON.parse(localStorage.getItem("inkwell_user"))).toEqual({ id: "u1", displayName: "Alice" });
});

test("shows the server's error message on the form when registration fails", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: false,
        json: async () => ({
            error: { code: "EMAIL_ALREADY_REGISTERED", message: "This email is already registered." },
        }),
    });

    renderAt("/register");
    await fillForm({ displayName: "Alice", email: "alice@example.com", password: "correcthorse" });
    await userEvent.click(screen.getByRole("button", { name: /register/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This email is already registered.");
    expect(localStorage.getItem("inkwell_access_token")).toBeNull();
});

test("rejects a password under 8 characters without calling the server", async () => {
    renderAt("/register");
    await fillForm({ displayName: "Alice", email: "alice@example.com", password: "1234567" });
    await userEvent.click(screen.getByRole("button", { name: /register/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
        "Password must be at least 8 characters."
    );
    expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("shows a generic error when the request itself fails", async () => {
    globalThis.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    renderAt("/register");
    await fillForm({ displayName: "Alice", email: "alice@example.com", password: "correcthorse" });
    await userEvent.click(screen.getByRole("button", { name: /register/i }));

    await waitFor(() =>
        expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong. Please try again.")
    );
});
