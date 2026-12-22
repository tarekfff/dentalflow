import { expect, test } from "@playwright/test";
import { addDays, zonedDate } from "@dentalflow/validation";
import { seedClinic } from "./helpers";

test("a follow-up is created on the profile, worked by reception and booked", async ({ page, request, context }) => {
  const { token, patientId } = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  const today = zonedDate(new Date(), "Africa/Algiers");
  const tomorrow = addDays(today, 1);

  // Create follow-up on the patient profile.
  await page.goto(`/patients/${patientId}`);
  await page.getByRole("button", { name: "Créer un suivi" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Créer le suivi" }).click();
  await expect(dialog.getByText("Champ obligatoire")).toBeVisible();
  await dialog.getByLabel("Motif").fill("Contrôle après détartrage");
  await dialog.getByLabel("À partir du").fill(today);
  await dialog.getByLabel("Jusqu'au (facultatif)").fill(addDays(today, -1));
  await dialog.getByRole("button", { name: "Créer le suivi" }).click();
  await expect(dialog.getByText("La date de fin doit être après la date de début.")).toBeVisible();
  await dialog.getByLabel("Jusqu'au (facultatif)").fill("");
  await dialog.getByLabel("Soin à prévoir (facultatif)").selectOption({ label: "Détartrage" });
  await dialog.getByLabel("Demandé par").selectOption({ label: "Dr Saadi" });
  await dialog.getByRole("button", { name: "Créer le suivi" }).click();
  await expect(dialog).toBeHidden();
  const list = page.getByTestId("patient-follow-ups");
  await expect(list).toContainText("Contrôle après détartrage");
  await expect(list).toContainText("À appeler");

  // Reception: due today, unreachable with a note.
  await page.goto("/follow-ups");
  const row = page.locator('[data-follow-up="Belkacem"]');
  await expect(row).toContainText("Contrôle après détartrage");
  await expect(page.getByTestId("follow-ups")).toContainText("Aujourd'hui1");
  await row.getByRole("button", { name: "Plus d'actions" }).click();
  await page.getByRole("menuitem", { name: "Injoignable" }).click();
  const action = page.getByRole("dialog");
  await action.getByLabel("Note (facultatif)").fill("Rappeler après 17h");
  await action.getByRole("button", { name: "Valider" }).click();
  await expect(action).toBeHidden();
  await expect(row).toContainText("Injoignable");
  await expect(row).toContainText("« Rappeler après 17h »");
  await expect(row).toContainText("1 appel");

  // Book from the follow-up: patient, service and dentist are filled in.
  await row.getByRole("button", { name: "Prendre RDV" }).click();
  const booking = page.getByRole("dialog");
  await expect(booking.getByText("Suivi : Contrôle après détartrage")).toBeVisible();
  await expect(booking.getByTestId("booking-patient")).toContainText("Amina Belkacem");
  await expect(booking.getByLabel("Soin", { exact: true }).locator("option:checked")).toHaveText(/Détartrage/);
  await expect(booking.getByLabel("Dentiste", { exact: true }).locator("option:checked")).toHaveText("Dr Saadi");
  await booking.getByLabel("Date", { exact: true }).fill(tomorrow);
  await booking.getByTestId("free-slots").getByRole("button", { name: "09:00" }).click();
  await booking.getByRole("button", { name: "Réserver" }).click();
  await expect(booking).toBeHidden();

  // It leaves the to-do list and shows as booked.
  await expect(page.getByText("Rien à traiter aujourd'hui.")).toBeVisible();
  await page.getByRole("link", { name: "Traités" }).click();
  await expect(row).toContainText("Rendez-vous pris");
  await expect(row).toContainText("09:00");

  // The appointment is on the calendar.
  await page.goto(`/appointments?view=day&date=${tomorrow}`);
  await expect(page.getByTestId("column-Dr Saadi").getByTestId("appointment")).toHaveAccessibleName(/Amina Belkacem, 09:00/);
});
