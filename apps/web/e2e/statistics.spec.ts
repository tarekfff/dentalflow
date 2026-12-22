import { expect, test, type APIRequestContext } from "@playwright/test";
import { addDays, zonedDate, zonedTimeToUtc } from "@dentalflow/validation";
import { seedClinic } from "./helpers";

const API = "http://localhost:4000";
const TZ = "Africa/Algiers";

/** A visit tomorrow at 9:00. */
async function bookVisit(request: APIRequestContext, token: string, patientId: string) {
  const headers = { Authorization: `Bearer ${token}` };
  const [service] = await (await request.get(`${API}/services`, { headers })).json();
  const [dentist] = await (await request.get(`${API}/dentists`, { headers })).json();
  const today = zonedDate(new Date(), TZ);
  const booked = await request.post(`${API}/appointments`, {
    headers,
    data: {
      patientId,
      serviceId: service.id,
      dentistId: dentist.id,
      startsAt: zonedTimeToUtc(addDays(today, 1), 9 * 60, TZ).toISOString(),
    },
  });
  expect(booked.ok(), await booked.text()).toBeTruthy();
}

test("the overview shows the day and the clinic's numbers, over the chosen period", async ({
  page,
  request,
  context,
}) => {
  const { token } = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  await page.goto("/overview");
  await expect(page.getByTestId("today")).toContainText("0 / 0");
  const activity = page.getByTestId("activity");
  await expect(activity).toContainText("1 au total");
  await expect(activity).toContainText("Aucun rendez-vous sur cette période.");
  // Money has its own page.
  await expect(page.getByRole("main")).not.toContainText("DA");

  await activity.getByRole("link", { name: "12 mois" }).click();
  await expect(page).toHaveURL(/period=12m$/);
  await expect(activity.getByRole("link", { name: "12 mois" })).toHaveAttribute("aria-current", "page");
});

test("the owner sets a price and sees what is booked in the finances", async ({ page, request, context }) => {
  const { token, patientId } = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  await page.goto("/overview");
  await page.getByRole("link", { name: "Finances" }).click();
  await page.getByRole("link", { name: "Ajouter mes tarifs" }).click();
  await expect(page).toHaveURL(/\/settings\/services$/);

  await page.getByRole("button", { name: "Modifier Détartrage" }).click();
  await page.getByLabel("Tarif (DA)").fill("5000");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("services")).toContainText(/5\s000\sDA/);

  await bookVisit(request, token, patientId);
  await page.getByRole("link", { name: "Finances" }).click();
  const main = page.getByRole("main");
  await expect(main).toContainText("Ce n'est pas l'argent encaissé.");
  await expect(main).toContainText("1 visite dans les 30 prochains jours");
  await expect(main).toContainText(/5\s000\sDA/);
});

test("a chart tells its numbers to the keyboard", async ({ page, request, context }) => {
  const { token } = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  const [service] = await (
    await request.get(`${API}/services`, { headers: { Authorization: `Bearer ${token}` } })
  ).json();
  await request.patch(`${API}/services/${service.id}`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { price: 5000 },
  });
  await page.goto("/finances?period=7d");
  const chart = page.getByRole("group", { name: "Total depuis le début de la période" });
  await chart.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(chart.getByRole("status")).toContainText(/0\sDA/);
  await page.keyboard.press("Escape");
  await expect(chart.getByRole("status")).toHaveCount(0);
});

test("reception has no finance page", async ({ page, request, context }) => {
  const { token } = await seedClinic(request);
  const email = `desk-${Date.now().toString(36)}@example.com`;
  const invitation = await (
    await request.post(`${API}/invitations`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { email, role: "RECEPTIONIST" },
    })
  ).json();
  const member = await (
    await request.post(`${API}/invitations/accept`, {
      data: { token: invitation.token, name: "Samia", password: "password123" },
    })
  ).json();
  await context.addCookies([{ name: "df_session", value: member.accessToken, url: "http://localhost:3000" }]);
  await page.goto("/finances");
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole("link", { name: "Suivis" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Finances" })).toHaveCount(0);
});
