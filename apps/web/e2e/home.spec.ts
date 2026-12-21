import { expect, test } from "@playwright/test";

test("home page shows the API health result", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "DentalFlow" })).toBeVisible();

  const status = page.getByTestId("api-status");
  await expect(status).toHaveAttribute("data-status", "ok");
  await expect(status.getByText("API healthy")).toBeVisible();
  await expect(page.getByTestId("check-database")).toHaveText("up");
  await expect(page.getByTestId("check-redis")).toHaveText("up");
});
