// Component integration test: the nav bar reads the real stored session
// and reacts to login/logout. Only localStorage (via test-setup) is real
// infrastructure here; nothing is mocked.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { test, expect, beforeEach } from "vitest";
import { NavBar } from "../NavBar";
import { signIn } from "../../lib/auth";

beforeEach(() => {
    localStorage.clear();
});

function renderNav() {
    return render(<NavBar />, { wrapper: MemoryRouter });
}

test("signed out: shows Log in and Register, not Write or Log out", () => {
    renderNav();

    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Write" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
});

test("signed in: shows Write, the display name and Log out", () => {
    signIn("tok-123", { id: "u1", displayName: "Alice" });

    renderNav();

    expect(screen.getByRole("link", { name: "Write" })).toBeInTheDocument();
    expect(screen.getByText("Signed in as Alice")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
});

test("Log out clears the stored token and user and switches the nav back", async () => {
    signIn("tok-123", { id: "u1", displayName: "Alice" });
    renderNav();

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(localStorage.getItem("inkwell_access_token")).toBeNull();
    expect(localStorage.getItem("inkwell_user")).toBeNull();
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
});
