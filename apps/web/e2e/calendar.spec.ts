import { expect, test, type APIRequestContext } from "@playwright/test";
import { addDays, zonedDate } from "@dentalflow/validation";

const API = "http://localhost:4000";

/** A clinic with two dentists (8:00–18:00 every day), one service and one patient, set up through the API. */
async function seedClinic(request: APIRequestContext) {
  const run = `cal-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const signup = await request.post(`${API}/auth/signup`, {
    data: { clinicName: `Cabinet ${run}`, name: "Yasmine Haddad", email: `owner-${run}@example.com`, password: "password123" },
  });
  expect(signup.ok()).toBeTruthy();
  const { accessToken } = (await signup.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}` };
  const post = async (path: string, data: unknown, method: "post" | "put" = "post") => {
    const res = await request[method](`${API}${path}`, { headers, data });
    expect(res.ok(), `${path}: ${await res.text()}`).toBeTruthy();
    return res.json();
  };

  const week = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 8 * 60, endMinute: 18 * 60 }));
  const benali = await post("/dentists", { displayName: "Dr Benali", color: "#2563eb" });
  const saadi = await post("/dentists", { displayName: "Dr Saadi", color: "#16a34a" });
  await post(`/dentists/${benali.id}/availability`, { slots: week }, "put");
  await post(`/dentists/${saadi.id}/availability`, { slots: week }, "put");
  await post("/services", { name: "Détartrage", durationMinutes: 30, bufferMinutes: 0 });
  await post("/patients", { firstName: "Amina", lastName: "Belkacem", phone: "0555123456", preferredChannel: "PHONE" });
  return accessToken;
}

test("book, move, confirm and cancel an appointment on the calendar", async ({ page, request, context }) => {
  const token = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  const tomorrow = addDays(zonedDate(new Date(), "Africa/Algiers"), 1);

  // Day view: one column per dentist.
  await page.goto(`/appointments?view=day&date=${tomorrow}`);
  const day = page.getByTestId("day-view");
  await expect(day).toContainText("Dr Benali");
  await expect(day).toContainText("Dr Saadi");

  // Click 10:00 in Dr Benali's column (8:00 is the top, 1.6 px per minute).
  const benali = page.getByTestId("column-Dr Benali");
  await benali.click({ position: { x: 40, y: 120 * 1.6 + 5 } });
  const booking = page.getByRole("dialog");
  await expect(booking.getByRole("heading", { name: "Nouveau rendez-vous" })).toBeVisible();
  await booking.getByRole("textbox", { name: "Patient" }).fill("Belk");
  await booking.getByRole("option", { name: /BELKACEM Amina/ }).click();
  await expect(booking.getByTestId("booking-patient")).toContainText("Amina Belkacem");
  await expect(booking.getByRole("button", { name: "10:00", pressed: true })).toBeVisible();
  await booking.getByRole("button", { name: "Réserver" }).click();
  await expect(booking).toBeHidden();

  const appointment = benali.getByTestId("appointment");
  await expect(appointment).toHaveAccessibleName(/Amina Belkacem, 10:00, En attente/);

  // Drag it to 11:00 in Dr Saadi's column.
  const saadi = page.getByTestId("column-Dr Saadi");
  const from = (await appointment.boundingBox())!;
  const to = (await saadi.boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, from.y + 30, { steps: 5 });
  await page.mouse.move(to.x + 40, from.y + 10 + 60 * 1.6, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByText("Rendez-vous déplacé.")).toBeVisible();
  const moved = saadi.getByTestId("appointment");
  await expect(moved).toHaveAccessibleName(/Amina Belkacem, 11:00/);
  await expect(benali.getByTestId("appointment")).toHaveCount(0);

  await moved.click();
  const details = page.getByRole("dialog");
  await details.getByRole("button", { name: "Confirmer" }).click();
  await expect(moved).toHaveAccessibleName(/Confirmé/);

  // Week view for Dr Saadi shows the appointment.
  await page.getByRole("link", { name: "Semaine" }).click();
  await expect(page).toHaveURL(/view=week/);
  await page.getByLabel("Dentiste", { exact: true }).selectOption({ label: "Dr Saadi" });
  await expect(page.getByTestId("week-view")).toContainText("Amina Belkacem");

  // The patient profile lists it and links back to that day.
  await page.goto("/patients");
  await page.getByRole("link", { name: /belkacem/i }).first().click();
  await expect(page.getByTestId("patient-upcoming")).toContainText("Détartrage");
  await expect(page.getByTestId("patient-upcoming")).toContainText("Dr Saadi");
  await page.getByTestId("patient-upcoming").getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`view=day&date=${tomorrow}`));

  // Cancel it from the day view; it disappears from the calendar.
  await saadi.getByTestId("appointment").click();
  await page.getByRole("dialog").getByRole("button", { name: "Annuler le rendez-vous" }).click();
  await page.getByRole("dialog").getByLabel("Motif (facultatif)").fill("Le patient a appelé");
  await page.getByRole("dialog").getByRole("button", { name: "Confirmer l'annulation" }).click();
  await expect(saadi.getByTestId("appointment")).toHaveCount(0);
});
