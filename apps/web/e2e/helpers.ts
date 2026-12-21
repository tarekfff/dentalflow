import { expect, type Page } from "@playwright/test";

/** Signs up a fresh clinic (tests run against the dev database). */
export async function signUpClinic(page: Page, prefix: string) {
  const run = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const owner = {
    clinic: `Cabinet ${run}`,
    name: "Yasmine Haddad",
    email: `owner-${run}@example.com`,
    password: "password123",
  };
  await page.goto("/signup");
  await page.getByLabel("Nom du cabinet").fill(owner.clinic);
  await page.getByLabel("Votre nom").fill(owner.name);
  await page.getByLabel("E-mail").fill(owner.email);
  await page.getByLabel("Mot de passe").fill(owner.password);
  await page.getByRole("button", { name: "Créer le cabinet" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  return { run, ...owner };
}
