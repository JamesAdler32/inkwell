import { render, screen } from "@testing-library/react";
import { test, expect } from "vitest";
import { PostCard } from "../PostCard";

const publishedAt = "2026-11-15T12:00:00.000Z";
const expectedDate = new Date(publishedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
});

test("shows the author's display name and the publish date", () => {
    render(
        <PostCard
            post={{
                id: "1",
                title: "Hello",
                body: "Body text",
                publishedAt,
                author: { id: "u1", displayName: "Alice" },
            }}
        />
    );

    expect(screen.getByText("By Alice")).toBeInTheDocument();
    expect(screen.getByText(expectedDate)).toHaveAttribute("dateTime", publishedAt);
});

test("renders without an author or date instead of crashing", () => {
    render(<PostCard post={{ id: "1", title: "Hello", body: "Body text" }} />);

    expect(screen.getByRole("heading", { name: "Hello" })).toBeInTheDocument();
    expect(screen.queryByText(/^By /)).not.toBeInTheDocument();
    expect(screen.queryByRole("time")).not.toBeInTheDocument();
});
