import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { test, expect, beforeEach } from "vitest";
import { RequireAuth } from "../RequireAuth";
import { signIn } from "../../lib/auth";

beforeEach(() => {
    localStorage.clear();
});

function renderAt(path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="/write"
                    element={
                        <RequireAuth>
                            <p>Editor page</p>
                        </RequireAuth>
                    }
                />
                <Route path="/login" element={<p>Login page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

test("sends a signed-out visitor from /write to /login", () => {
    renderAt("/write");

    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Editor page")).not.toBeInTheDocument();
});

test("lets a signed-in user reach /write", () => {
    signIn("tok-123", { id: "u1", displayName: "Alice" });

    renderAt("/write");

    expect(screen.getByText("Editor page")).toBeInTheDocument();
});
