import { expect, test } from "@playwright/test";
import { signUpClinic } from "./helpers";

test("the owner adds a dentist and opens their account from the same window", async ({ page, browser }) => {
  const { run, clinic } = await signUpClinic(page, "account");
  await page.goto("/settings/dentists");
  await page.getByRole("button", { name: "Ajouter un dentiste" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nom affiché").fill("Dr Arab");
  const save = dialog.getByRole("button", { name: "Enregistrer et créer le lien" });
  await save.click();
  await expect(dialog.getByText("Adresse e-mail invalide")).toBeVisible();
  const email = `arab-${run}@example.com`;
  await dialog.getByLabel("E-mail du dentiste").fill(email);
  await save.click();

  await expect(dialog.getByRole("heading", { name: "Envoyez ce lien au dentiste" })).toBeVisible();
  const shown = await dialog.getByTestId("share-url").textContent();
  expect(shown).toMatch(/^localhost:3000\/invite\/[\w-]+$/);
  const whatsapp = await dialog.getByRole("link", { name: "Envoyer par WhatsApp" }).getAttribute("href");
  expect(new URL(whatsapp!).searchParams.get("text")).toContain(`http://${shown}`);
  await dialog.getByRole("button", { name: "Terminé" }).click();
  await expect(dialog).toBeHidden();
  const dentists = page.getByTestId("dentists");
  await expect(dentists).toContainText(email);
  await expect(dentists).toContainText("compte pas encore ouvert");

  // The dentist opens the link and chooses a password.
  const other = await browser.newContext();
  const invitee = await other.newPage();
  await invitee.goto(`http://${shown}`);
  await expect(invitee.getByText(`Rejoindre ${clinic}`)).toBeVisible();
  await expect(invitee.getByLabel("Votre nom")).toHaveValue("Dr Arab");
  await invitee.getByLabel("Mot de passe").fill("password456");
  await invitee.getByRole("button", { name: "Rejoindre le cabinet" }).click();
  await expect(invitee).toHaveURL(/\/overview$/);
  await expect(invitee.getByRole("link", { name: "Finances" })).toHaveCount(0);
  await other.close();

  // Still one profile, now linked: nothing left to create.
  await page.reload();
  await expect(dentists.getByRole("row")).toHaveCount(2);
  await expect(dentists).not.toContainText(email);
  await expect(dentists.getByRole("button", { name: "Créer un compte" })).toHaveCount(0);
});

test("a dentist added without an account can get one later", async ({ page }) => {
  const { run } = await signUpClinic(page, "later");
  await page.goto("/settings/dentists");
  await page.getByRole("button", { name: "Ajouter un dentiste" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nom affiché").fill("Dr Saadi");
  await dialog.getByRole("radio", { name: "Pas de compte" }).check();
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toBeHidden();

  const dentists = page.getByTestId("dentists");
  await dentists.getByRole("button", { name: "Créer un compte" }).click();
  await expect(dialog.getByLabel("Nom affiché")).toHaveValue("Dr Saadi");
  // The owner's own address is already used in this clinic.
  await dialog.getByLabel("E-mail du dentiste").fill(`owner-${run}@example.com`);
  await dialog.getByRole("button", { name: "Enregistrer et créer le lien" }).click();
  await expect(dialog.getByText("Cette personne a déjà un compte dans ce cabinet.")).toBeVisible();
  await dialog.getByLabel("E-mail du dentiste").fill(`saadi-${run}@example.com`);
  await dialog.getByRole("button", { name: "Enregistrer et créer le lien" }).click();
  await expect(dialog.getByTestId("share-url")).toBeVisible();
  await dialog.getByRole("button", { name: "Terminé" }).click();
  await expect(dentists.getByRole("button", { name: "Nouveau lien" })).toBeVisible();
});
