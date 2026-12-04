import { expect, test } from "@playwright/test";

test("home page shows the title and sim version", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Baseball GM Sim",
  );
  await expect(page.getByText("Pre-alpha. Nothing to play yet.")).toBeVisible();
  await expect(page.getByText("Sim v0.4.0")).toBeVisible();
});
