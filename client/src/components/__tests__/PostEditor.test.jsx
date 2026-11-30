// A component integration test: renders PostEditor for real, simulates
// real user interaction, and mocks only the network boundary (fetch) —
// everything else (React state, event handlers, rendering) is real.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { PostEditor } from "../PostEditor";
import { signIn } from "../../lib/auth";

beforeEach(() => {
    globalThis.fetch = vi.fn();
});

test("shows an error message anchored to the form when publish fails", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: false,
        json: async () => ({ error: { message: "Title is required." } }),
    });
    
    render(<PostEditor />, { wrapper: MemoryRouter });
    
    await userEvent.type(screen.getByLabelText(/body/i), "Some content");
    await userEvent.click(screen.getByRole("button", { name: /publish/i }));
    
    expect(await screen.findByRole("alert")).toHaveTextContent("Title is required.");
});

test("sends only title and body; the author comes from the token, not the client", async () => {
    localStorage.clear();
    signIn("tok-123", { id: "u1", displayName: "Alice" });
    globalThis.fetch.mockResolvedValue({ ok: true, status: 201, json: async () => ({}) });

    render(<PostEditor />, { wrapper: MemoryRouter });

    await userEvent.type(screen.getByLabelText(/title/i), "Hello");
    await userEvent.type(screen.getByLabelText(/body/i), "World");
    await userEvent.click(screen.getByRole("button", { name: /publish/i }));

    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    const [, options] = globalThis.fetch.mock.calls[0];
    expect(JSON.parse(options.body)).toEqual({ title: "Hello", body: "World" });
    expect(options.headers.Authorization).toBe("Bearer tok-123");
});

test("a 401 from publishing signs the user out and sends them to /login", async () => {
    localStorage.clear();
    signIn("expired-token", { id: "u1", displayName: "Alice" });
    globalThis.fetch.mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: "UNAUTHENTICATED", message: "Invalid or expired token." } }),
    });

    render(
        <MemoryRouter initialEntries={["/write"]}>
            <Routes>
                <Route path="/write" element={<PostEditor />} />
                <Route path="/login" element={<p>Login page</p>} />
            </Routes>
        </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText(/title/i), "Hello");
    await userEvent.type(screen.getByLabelText(/body/i), "World");
    await userEvent.click(screen.getByRole("button", { name: /publish/i }));

    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(localStorage.getItem("inkwell_access_token")).toBeNull();
    expect(localStorage.getItem("inkwell_user")).toBeNull();
});