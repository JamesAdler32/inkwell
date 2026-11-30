// Section 4.1's device-diversity principle, and Section 4.2's chosen
// headless-browser testing strategy, applied directly: the same user
// journey is run once per viewport, not just once at an arbitrary
// default size.
//
// The whole journey goes through the real UI: register, publish, log out,
// confirm /write is protected, then log back in. Nothing here calls the API
// directly.

import { test, expect, devices } from "@playwright/test";

const viewports = [
    {
        name: "mobile", viewport: devices["iPhone 13"].viewport
    },
    {
        name: "tablet",
        viewport: { width: 768, height: 1024 },
    },
    {
        name: "desktop", viewport: { width: 1280, height: 800 }
    },
];

const DISPLAY_NAME = "E2E Tester";
const PASSWORD = "correcthorse";

for (const viewport of viewports) {
    test.describe(`publish flow — ${viewport.name}`, () => {
        test.use({ viewport: viewport.viewport });

        test("a user can register, publish, log out and log back in", async ({ page }) => {
            // Verification fix: a fixed email/title collides across repeated
            // runs of this suite against the same dev database (no isolated
            // e2e database exists). A per-run suffix sidesteps it.
            const runId = Date.now();
            const email = `e2e-${viewport.name}-${runId}@example.com`;
            const title = `Hello from ${viewport.name} (${runId})`;

            // Register through the form. Success signs the user in and
            // lands on the feed.
            await page.goto("http://localhost:5173/register");
            await page.getByLabel("Display name").fill(DISPLAY_NAME);
            await page.getByLabel("Email").fill(email);
            await page.getByLabel("Password").fill(PASSWORD);
            await page.getByRole("button", { name: "Register" }).click();

            await expect(page).toHaveURL("http://localhost:5173/");
            await expect(page.getByText(`Signed in as ${DISPLAY_NAME}`)).toBeVisible();

            // Publish a post.
            // Section 4.1: real interaction, not simulated events — Playwright
            // drives an actual browser, so this exercises real focus order,
            // real touch/click handling, and real CSS layout.
            await page.getByRole("link", { name: "Write", exact: true }).click();
            await page.getByLabel("Title").fill(title);
            await page.getByLabel("Body").fill("Published end to end.");
            await page.getByRole("button", { name: "Publish" }).click();

            // Verification fix: a bare getByText() here passes even when
            // publishing fails server-side, because it matches the leftover
            // value still sitting in the unsubmitted <input>. Assert the
            // navigation first, then the rendered post.
            await expect(page).toHaveURL("http://localhost:5173/");

            // Section 4.3 (UX testing): the post appears in the feed with its
            // author, so the card shows "By E2E Tester".
            const postCard = page.getByRole("listitem").filter({
                has: page.getByRole("heading", { name: title }),
            });
            await expect(postCard).toBeVisible();
            await expect(postCard).toContainText(`By ${DISPLAY_NAME}`);

            // Log out clears the session and the nav switches back.
            await page.getByRole("button", { name: "Log out" }).click();
            await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
            await expect(page.getByRole("link", { name: "Write", exact: true })).toHaveCount(0);

            // /write is protected: a signed-out visitor is sent to the login page.
            await page.goto("http://localhost:5173/write");
            await expect(page).toHaveURL("http://localhost:5173/login");

            // Log back in through the form.
            await page.getByLabel("Email").fill(email);
            await page.getByLabel("Password").fill(PASSWORD);
            await page.getByRole("button", { name: "Log In" }).click();

            await expect(page).toHaveURL("http://localhost:5173/");
            await expect(page.getByText(`Signed in as ${DISPLAY_NAME}`)).toBeVisible();
        });
    });
}
