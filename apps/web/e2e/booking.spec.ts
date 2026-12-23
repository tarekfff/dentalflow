import { expect, test } from "@playwright/test";
import { linkWhatsapp, seedClinic } from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("a patient books online on a phone, then reschedules and cancels with the link", async ({ page, request }) => {
  const { slug, token, organizationId } = await seedClinic(request);
  await linkWhatsapp(request, token, organizationId);

  await page.goto(`/book/${slug}`);
  await expect(page.getByText("Étape 1 sur 4")).toBeVisible();
  await page.getByRole("button", { name: /Détartrage/ }).click();
  await page.getByRole("button", { name: /Peu importe/ }).click();

  // Tomorrow, first free time.
  const days = page.getByRole("option");
  await days.nth(1).click();
  const slots = page.getByTestId("public-slots");
  await slots.getByRole("button", { name: "09:00" }).click();

  await page.getByRole("button", { name: /^Continuer/ }).click();

  await expect(page.getByText("Étape 4 sur 4")).toBeVisible();
  await expect(page.getByTestId("booking-summary")).toContainText("09:00");
  await page.getByRole("button", { name: "Confirmer le rendez-vous" }).click();
  await expect(page.getByText("Champ obligatoire").first()).toBeVisible();
  await page.getByLabel("Prénom").fill("Nadia");
  await page.getByLabel("Nom", { exact: true }).fill("Cherif");
  await page.getByLabel("Téléphone").fill("0555 66 77 88");
  // WhatsApp is off until the patient asks for it, and starts from the phone number.
  const whatsapp = page.getByRole("switch", { name: /WhatsApp/ });
  // The step left behind stays in the page, hidden.
  const number = page.getByLabel("Numéro WhatsApp").filter({ visible: true });
  await expect(whatsapp).not.toBeChecked();
  await whatsapp.click();
  await expect(number).toHaveValue("0555 66 77 88");
  await number.fill("0770 11 22 33");
  await page.getByRole("button", { name: "Confirmer le rendez-vous" }).click();

  // The confirmation is the manage page.
  await expect(page).toHaveURL(/\/rdv\/[A-Za-z0-9_-]{32}\?new=1$/);
  await expect(page.getByText("Rendez-vous enregistré")).toBeVisible();
  const details = page.getByTestId("booking-details");
  await expect(details).toContainText("09:00");
  await expect(details).toContainText("Détartrage");
  await expect(details).toContainText("En attente");

  // The choice was kept, and can be changed or turned off here.
  await expect(whatsapp).toBeChecked();
  await expect(number).toHaveValue("0770 11 22 33");
  await number.fill("0661000001");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Choix WhatsApp enregistré.")).toBeVisible();
  await expect(number).toHaveValue("0661 00 00 01");
  await whatsapp.click();
  await expect(page.getByText("Notifications WhatsApp désactivées.")).toBeVisible();
  await page.reload();
  await expect(whatsapp).not.toBeChecked();

  // Reschedule to 10:30 the same day.
  await page.getByRole("button", { name: "Déplacer" }).click();
  await page.getByRole("option").nth(1).click();
  await page.getByTestId("public-slots").getByRole("button", { name: "10:30" }).click();
  await page.getByRole("button", { name: "Déplacer à ce créneau" }).click();
  await expect(page.getByText("Rendez-vous déplacé.")).toBeVisible();
  await expect(details).toContainText("10:30");

  // Cancel.
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await page.getByRole("button", { name: "Oui, annuler" }).click();
  await expect(page.getByText("Ce rendez-vous est annulé.")).toBeVisible();
  await expect(details).toContainText("Annulé");
  await expect(page.getByRole("link", { name: "Prendre un nouveau rendez-vous" })).toHaveAttribute("href", `/book/${slug}`);
});

test("without a linked WhatsApp the booking page does not offer it", async ({ page, request }) => {
  const { slug } = await seedClinic(request);
  await page.goto(`/book/${slug}`);
  await page.getByRole("button", { name: /Détartrage/ }).click();
  await page.getByRole("button", { name: /Peu importe/ }).click();
  await page.getByRole("option").nth(1).click();
  await page.getByTestId("public-slots").getByRole("button", { name: "09:00" }).click();
  await page.getByRole("button", { name: /^Continuer/ }).click();
  await expect(page.getByLabel("Prénom")).toBeVisible();
  await expect(page.getByRole("switch", { name: /WhatsApp/ })).toHaveCount(0);
});

test("unknown clinics and links show a clear message", async ({ page }) => {
  await page.goto("/book/no-such-clinic-xyz");
  await expect(page.getByText("Cabinet introuvable")).toBeVisible();
  await page.goto("/rdv/not-a-valid-token-at-all-000000");
  await expect(page.getByText("Ce lien de rendez-vous n'est pas valide.")).toBeVisible();
});
