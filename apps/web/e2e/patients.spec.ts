import { expect, test } from "@playwright/test";
import { signUpClinic } from "./helpers";

test("a receptionist adds, finds and edits a patient", async ({ page }) => {
  await signUpClinic(page, "patients");
  await page.getByRole("link", { name: "Patients" }).click();
  await expect(page.getByText("Aucun patient pour le moment.")).toBeVisible();

  // Validation in French.
  await page.getByRole("button", { name: "Nouveau patient" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Téléphone").fill("12");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog.getByText("Champ obligatoire").first()).toBeVisible();
  await expect(dialog.getByText("Valeur invalide")).toBeVisible();

  // Create: lands on the profile.
  await dialog.getByLabel("Prénom").fill("Amina");
  await dialog.getByLabel("Nom", { exact: true }).fill("Belkacem");
  await dialog.getByLabel("Téléphone").fill("0555123456");
  await dialog.getByLabel("E-mail").fill("amina@example.com");
  await dialog.getByLabel("Date de naissance").fill("1990-04-12");
  await dialog.getByLabel("Canal préféré").selectOption("WHATSAPP");
  await dialog.getByLabel("Notes administratives").fill("Préfère le matin");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/patients\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Amina Belkacem" })).toBeVisible();
  const contact = page.getByTestId("patient-contact");
  await expect(contact).toContainText("0555 12 34 56");
  await expect(contact).toContainText("WhatsApp");
  await expect(contact).toContainText("ans)");
  await expect(page.getByTestId("patient-notes")).toHaveText("Préfère le matin");

  // Edit.
  await page.getByRole("button", { name: "Modifier" }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Téléphone")).toHaveValue("0555 12 34 56");
  await dialog.getByLabel("Notes administratives").fill("Rappeler après 17h");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("patient-notes")).toHaveText("Rappeler après 17h");

  // A second patient, then search.
  await page.getByRole("link", { name: "Tous les patients" }).click();
  await page.getByRole("button", { name: "Nouveau patient" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Prénom").fill("Karim");
  await dialog.getByLabel("Nom", { exact: true }).fill("Ziani");
  await dialog.getByLabel("Téléphone").fill("0770 11 22 33");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("heading", { name: "Karim Ziani" })).toBeVisible();
  await page.getByRole("link", { name: "Tous les patients" }).click();

  const table = page.getByTestId("patients");
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(page.getByText(/^2 patients ·/)).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Rechercher un patient…" });
  await search.fill("0555 12");
  await expect(page).toHaveURL(/q=0555/);
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table).toContainText("BELKACEM Amina");

  await search.fill("ziani");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table).toContainText("ZIANI Karim");

  await search.fill("personne");
  await expect(page.getByText("Aucun patient ne correspond à cette recherche.")).toBeVisible();

  // Archive Karim; he leaves the active list.
  await search.fill("");
  await table.getByRole("link", { name: "ZIANI Karim" }).click();
  await page.getByRole("button", { name: "Archiver" }).click();
  await expect(page.getByText("Archivé", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tous les patients" }).click();
  await expect(page.getByTestId("patients").getByRole("row")).toHaveCount(2);
  await expect(page.getByText(/^1 patient ·/)).toBeVisible();
});
