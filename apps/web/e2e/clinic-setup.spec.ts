import { expect, test } from "@playwright/test";
import { signUpClinic } from "./helpers";

test("owner sets up dentists, working hours and services", async ({ page }) => {
  await signUpClinic(page, "setup");

  // Dentists
  await page.goto("/settings/dentists");
  await expect(page.getByText("Aucun dentiste pour le moment.")).toBeVisible();
  await page.getByRole("button", { name: "Ajouter un dentiste" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nom affiché").fill("Dr Benali");
  await dialog.locator("label", { has: page.getByLabel("#7c3aed") }).click();
  await expect(dialog.getByLabel("#7c3aed")).toBeChecked();
  await dialog.getByRole("radio", { name: "Utiliser un compte du cabinet" }).check();
  await dialog.getByLabel("Compte lié").selectOption({ label: "Yasmine Haddad" });
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toBeHidden();
  const dentists = page.getByTestId("dentists");
  await expect(dentists).toContainText("Dr Benali");
  await expect(dentists).toContainText("Yasmine Haddad");

  // Working hours
  await dentists.getByRole("link", { name: "Horaires" }).click();
  await expect(page.getByText("Horaires de Dr Benali")).toBeVisible();
  await page.getByRole("switch", { name: "Suivre les horaires du cabinet" }).click();
  const sunday = page.locator('[data-weekday="7"]');
  await sunday.getByRole("button", { name: "Ajouter une plage" }).click();
  await sunday.getByRole("button", { name: "Ajouter une plage" }).click();
  await expect(sunday.getByLabel("Dimanche De")).toHaveCount(2);
  await page.getByRole("button", { name: "Copier sur dimanche–jeudi" }).click();

  // An overlapping range is refused before saving.
  await sunday.getByLabel("Dimanche De").nth(1).fill("11:00");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Dimanche : Les plages se chevauchent.")).toBeVisible();
  await sunday.getByLabel("Dimanche De").nth(1).fill("14:00");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Horaires enregistrés." })).toBeVisible();

  await page.reload();
  const thursday = page.locator('[data-weekday="4"]');
  await expect(thursday.getByLabel("Jeudi De")).toHaveCount(2);
  await expect(thursday.getByLabel("Jeudi De").first()).toHaveValue("09:00");
  await expect(thursday.getByLabel("Jeudi à").nth(1)).toHaveValue("18:00");
  await expect(page.locator('[data-weekday="5"]')).toContainText("Fermé");

  // Services
  await page.getByRole("link", { name: "Soins" }).click();
  await page.getByRole("button", { name: "Ajouter un soin" }).click();
  const serviceDialog = page.getByRole("dialog");
  await serviceDialog.getByLabel("Nom du soin").fill("Détartrage");
  await serviceDialog.getByLabel("Durée (minutes)").fill("7");
  await serviceDialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(serviceDialog.getByText("Par pas de 5")).toBeVisible();
  await serviceDialog.getByLabel("Durée (minutes)").fill("30");
  await serviceDialog.getByLabel("Pause après (minutes)").fill("10");
  await serviceDialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(serviceDialog).toBeHidden();
  const services = page.getByTestId("services");
  await expect(services).toContainText("Détartrage");
  await expect(services).toContainText("30 min");
  await expect(services).toContainText("10 min");

  // Its icon comes from its name, until the owner picks another: then every page shows that one.
  const icon = (key: string) => services.locator(`[data-service-icon="${key}"]`);
  await expect(icon("scaling")).toBeVisible();
  await services.getByRole("button", { name: "Modifier Détartrage" }).click();
  const automatic = serviceDialog.getByRole("switch", { name: "Automatique, selon le nom" });
  await expect(automatic).toBeChecked();
  await expect(serviceDialog.getByRole("radio", { name: "Détartrage" })).toBeChecked();
  await serviceDialog.getByText("Gencives").click();
  await expect(automatic).not.toBeChecked();
  await serviceDialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(icon("gums")).toBeVisible();
  const slug = await page.getByRole("link", { name: "Réservation en ligne" }).getAttribute("href");
  const booking = await page.context().newPage();
  await booking.goto(slug!);
  await expect(
    booking.getByRole("button", { name: /Détartrage/ }).locator('[data-service-icon="gums"]'),
  ).toBeVisible();
  await booking.close();

  // Archive it.
  await services.getByRole("button", { name: "Archiver" }).click();
  await expect(services).toContainText("Archivé");
});
