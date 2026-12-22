import { expect, test } from "@playwright/test";
import { addDays, isoWeekday, zonedDate } from "@dentalflow/validation";
import { signUpClinic } from "./helpers";

const API = "http://localhost:4000";

test("clinic hours open every dentist's calendar, and booking says why there is no free time", async ({
  page,
  request,
  context,
}) => {
  await signUpClinic(page, "hours");
  const token = (await context.cookies()).find((c) => c.name === "df_session")!.value;
  const post = async (path: string, data: object) => {
    const res = await request.post(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, data });
    expect(res.ok(), await res.text()).toBeTruthy();
    return res.json();
  };
  const arab = await post("/dentists", { displayName: "Dr Arab", color: "#2563eb" });
  await post("/services", { name: "Détartrage", durationMinutes: 30, bufferMinutes: 0 });
  await post("/patients", { firstName: "Amina", lastName: "Belkacem", phone: "0555123456" });

  // The next Sunday, never today.
  let sunday = addDays(zonedDate(new Date(), "Africa/Algiers"), 1);
  while (isoWeekday(sunday) !== 7) sunday = addDays(sunday, 1);

  const dialog = page.getByRole("dialog");
  const openBooking = async (date: string) => {
    await page.goto(`/appointments?view=day&date=${date}`);
    await page.getByRole("button", { name: "Nouveau rendez-vous" }).click();
  };
  await openBooking(sunday);
  await expect(dialog.getByTestId("no-slots")).toContainText("Dr Arab n'a pas encore d'horaires de travail");
  await dialog.getByRole("link", { name: "Définir les horaires" }).click();
  await expect(page).toHaveURL(/\/settings\/hours$/);

  // An example is filled in; saving it opens the calendar.
  const list = page.getByTestId("dentist-hours");
  await expect(list).toContainText("Pas encore d'horaires");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Horaires enregistrés." })).toBeVisible();
  await expect(list).toContainText("Horaires du cabinet");

  await openBooking(addDays(sunday, -2));
  await expect(dialog.getByTestId("no-slots")).toContainText(/Dr Arab ne travaille pas le vendredi|déjà passée/);
  await dialog.getByLabel("Date").fill(addDays(sunday, 5));
  await expect(dialog.getByTestId("no-slots")).toContainText("Dr Arab ne travaille pas le vendredi.");
  await dialog.getByRole("button", { name: /^Aller au dimanche/ }).click();
  await expect(dialog.getByLabel("Date")).toHaveValue(addDays(sunday, 7));
  await expect(dialog.getByTestId("free-slots").getByRole("button").first()).toHaveText("09:00");

  // One dentist gets their own hours, then goes back to the clinic's.
  await page.goto("/settings/hours");
  await list.getByRole("link", { name: /Dr Arab/ }).click();
  await expect(page).toHaveURL(new RegExp(`/settings/dentists/${arab.id}$`));
  const follow = page.getByRole("switch", { name: "Suivre les horaires du cabinet" });
  const day = page.locator('[data-weekday="7"]').filter({ visible: true });
  const start = page.locator('[data-weekday="7"]').getByLabel("Dimanche De").filter({ visible: true }).first();
  await expect(day).toContainText("09:00 – 12:00");
  await expect(start).toHaveCount(0);
  await follow.click();
  await start.fill("10:00");
  await page.getByRole("button", { name: "Enregistrer" }).filter({ visible: true }).click();
  await expect(page.getByText("Horaires enregistrés.").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(follow).not.toBeChecked();
  await expect(start).toHaveValue("10:00");
  await follow.click();
  await expect(day).toContainText("09:00 – 12:00");
  await expect(follow).toBeEnabled();
  await page.reload();
  await expect(follow).toBeChecked();
});
