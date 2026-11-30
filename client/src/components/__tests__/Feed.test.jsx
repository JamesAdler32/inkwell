// Component test for Feed: the loading, empty, error and loaded states.
// Only the network boundary (fetch) is mocked.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { Feed } from "../Feed";

beforeEach(() => {
    globalThis.fetch = vi.fn();
});

function renderFeed() {
    return render(<Feed />, { wrapper: MemoryRouter });
}

test("shows a loading skeleton, not an error, while posts are being fetched", () => {
    globalThis.fetch.mockReturnValue(new Promise(() => {})); // never settles

    renderFeed();

    expect(screen.getByRole("status", { name: "Loading posts" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("shows the empty-state message when the server has no posts", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ posts: [], page: 1, hasMore: false }),
    });

    renderFeed();

    expect(await screen.findByText("No posts available.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test("shows an error message when the API returns an error", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: { code: "INTERNAL_ERROR", message: "Database unavailable" } }),
    });

    renderFeed();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load posts.");
    expect(screen.queryByText("No posts available.")).not.toBeInTheDocument();
});

test("shows an error message when a successful response has no posts array", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({}),
    });

    renderFeed();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load posts.");
    expect(screen.queryByText("No posts available.")).not.toBeInTheDocument();
});

test("shows an error message when the request itself fails", async () => {
    globalThis.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    renderFeed();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load posts.");
});

test("renders each post with its author", async () => {
    globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
            posts: [{ id: "p1", title: "Hello", body: "World", author: { id: "u1", displayName: "Alice" } }],
            page: 1,
            hasMore: false,
        }),
    });

    renderFeed();

    expect(await screen.findByRole("heading", { name: "Hello" })).toBeInTheDocument();
    expect(screen.getByText("By Alice")).toBeInTheDocument();
});
