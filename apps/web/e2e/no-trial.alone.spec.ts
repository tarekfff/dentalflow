import { expect, test } from "@playwright/test";
import type { AdminOfferDto } from "@dentalflow/validation";
import { createAdmin, type AdminCall } from "./helpers";

// Turning the trial off would break every test that signs up a clinic at the same time,
// so the config runs this file after all the others.
let adminCall: AdminCall;
let settings: AdminOfferDto["settings"];

test.beforeAll(async ({ request }) => {
  ({ adminCall } = await createAdmin(request));
  ({ settings } = (await adminCall(request, "get", "/offer")) as AdminOfferDto);
});

test.afterAll(async ({ request }) => {
  await adminCall(request, "put", "/settings", settings);
});

test("the home page follows the trial and the features marked as coming soon", async ({ page, request }) => {
  const whatsapp = page.locator("#whatsapp");

  await adminCall(request, "put", "/settings", { ...settings, trialEnabled: true, trialDays: 14, comingSoon: ["WHATSAPP"] });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Commencer mon essai gratuit" }).first()).toBeVisible();
  await expect(page.getByText("14 jours gratuits, sans carte bancaire.").first()).toBeVisible();
  await expect(whatsapp).toContainText("Bientôt disponible");

  await adminCall(request, "put", "/settings", { ...settings, trialEnabled: false, comingSoon: [] });
  await page.goto("/");
  await expect(page.getByTestId("plan-solo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Créer mon cabinet" }).first()).toBeVisible();
  await expect(page.getByText(/essai gratuit|jours gratuits/i)).toHaveCount(0);
  await expect(whatsapp).not.toContainText("Bientôt disponible");
});
