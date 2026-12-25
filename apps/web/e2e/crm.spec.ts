import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { addDays, zonedDate, zonedTimeToUtc } from "@dentalflow/validation";
import { seedClinic, signUpClinic } from "./helpers";

const API = "http://localhost:4000";
const TZ = "Africa/Algiers";

/** Opens a clinic's CRM; `call` talks to the API as its owner. */
async function openCrm(page: Page, request: APIRequestContext) {
  const clinic = await seedClinic(request);
  await page.context().addCookies([{ name: "df_session", value: clinic.token, url: "http://localhost:3000" }]);
  const call = async (method: "get" | "post" | "patch", path: string, data?: unknown) => {
    const res = await request[method](`${API}${path}`, {
      headers: { Authorization: `Bearer ${clinic.token}` },
      data,
    });
    const body = await res.text();
    expect(res.ok(), `${path}: ${body}`).toBeTruthy();
    return body ? JSON.parse(body) : null;
  };
  return { ...clinic, call };
}

const column = (page: Page, stage: string) => page.getByTestId("lead-board").getByRole("region", { name: stage });

/** WhatsApp opens in its own tab; the message is in its address. */
async function whatsappText(page: Page, click: () => Promise<void>) {
  await page.context().route(/wa\.me|whatsapp\.com/, (route) => route.fulfill({ body: "WhatsApp" }));
  const [tab] = await Promise.all([page.context().waitForEvent("page"), click()]);
  await tab.waitForLoadState();
  const url = new URL(tab.url());
  await tab.close();
  return { phone: url.pathname.slice(1), text: url.searchParams.get("text") };
}

test("a request is written down, answered, booked, and moves by itself when the patient comes", async ({
  page,
  request,
}) => {
  const { call } = await openCrm(page, request);
  const tomorrow = addDays(zonedDate(new Date(), TZ), 1);
  await page.goto("/overview");
  await page.getByRole("link", { name: "CRM" }).click();
  await expect(page.getByText("Aucune demande pour le moment.")).toBeVisible();

  // Written down while the phone is still in hand: a number, a first name, a source.
  await page.getByRole("button", { name: "Nouvelle demande" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog.getByLabel("Téléphone", { exact: true }).first()).toBeFocused();
  await dialog.getByLabel("Téléphone", { exact: true }).first().fill("0661 22 33 44");
  await dialog.getByLabel("Prénom").fill("Nour");
  await dialog.getByText("Instagram").click();
  await dialog.getByLabel("Soin demandé (facultatif)").selectOption({ label: "Détartrage" });
  await dialog.getByLabel("Note (facultatif)").fill("Demande le prix");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toBeHidden();
  const fresh = column(page, "Nouvelles");
  await expect(fresh.locator('[data-lead="Nour"]')).toContainText("Demande le prix");
  await expect(fresh.locator('[data-lead="Nour"]')).toContainText("Instagram");

  // Nobody answers: the call is noted and comes back tomorrow.
  await page.getByRole("button", { name: "Ouvrir la demande de Nour" }).click();
  const panel = page.getByTestId("lead-panel");
  await panel.getByRole("button", { name: "Pas de réponse" }).click();
  await expect(panel.getByRole("button", { name: "Demain" })).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Noter", exact: true }).click();
  await expect(panel).toContainText("Appel sans réponse");
  await panel.getByRole("button", { name: "Close" }).or(panel.getByRole("button", { name: "Fermer" })).click();
  // Still new: nobody has spoken to her yet.
  await expect(fresh.locator('[data-lead="Nour"]')).toContainText("1 essai");
  await expect(fresh.locator('[data-lead="Nour"]')).toContainText("À rappeler le");

  // A ready message, sent from the clinic's own WhatsApp.
  await fresh.getByRole("button", { name: "WhatsApp Nour" }).click();
  await expect(page.getByRole("dialog").getByLabel("Message")).toHaveValue(/Bonjour Nour.*Détartrage/);
  const sent = await whatsappText(page, () => page.getByRole("link", { name: "Ouvrir WhatsApp" }).click());
  expect(sent.phone).toBe("213661223344");
  expect(sent.text).toContain("Quel jour vous arrange");
  const card = column(page, "Contactées").locator('[data-lead="Nour"]');
  await expect(card).toContainText("2 essais");

  // Booking creates the patient record; only the last name is missing.
  await card.getByRole("button", { name: "Prendre RDV Nour" }).click();
  const booking = page.getByRole("dialog");
  await expect(booking.getByLabel("Soin", { exact: true }).locator("option:checked")).toHaveText(/Détartrage/);
  await booking.getByLabel("Date", { exact: true }).fill(tomorrow);
  await booking.getByTestId("free-slots").getByRole("button", { name: "09:00" }).click();
  await expect(booking.getByRole("button", { name: "Réserver" })).toBeDisabled();
  await booking.getByLabel("Nom de famille").fill("Haddad");
  await booking.getByRole("button", { name: "Réserver" }).click();
  await expect(booking).toBeHidden();
  await expect(column(page, "RDV pris").locator('[data-lead="Nour"]')).toContainText("09:00");

  // The visit takes place: the request is won without touching the CRM.
  const [patient] = (await call("get", "/patients?q=haddad")).items;
  const [visit] = await call(
    "get",
    `/appointments?from=${zonedTimeToUtc(tomorrow, 0, TZ).toISOString()}&to=${zonedTimeToUtc(addDays(tomorrow, 1), 0, TZ).toISOString()}`,
  );
  expect(visit.patient.id).toBe(patient.id);
  for (const status of ["ARRIVED", "COMPLETED"]) {
    await call("patch", `/appointments/${visit.id}/status`, { status });
  }
  await page.reload();
  await expect(column(page, "Venus").locator('[data-lead="Nour"]')).toBeVisible();

  await page.getByRole("link", { name: "Résultats" }).click();
  await expect(page.getByRole("main")).toContainText("1 demande, 1 venu");

  // The patient's page tells the whole story.
  await page.goto(`/patients/${patient.id}`);
  const story = page.getByTestId("patient-timeline");
  await expect(story).toContainText("Demande reçue (Instagram)");
  await expect(story).toContainText("Message WhatsApp");
  await expect(story).toContainText("Visite terminée · Détartrage");
});

test("requests are dragged between columns, and a lost one keeps its reason", async ({ page, request }) => {
  const { call } = await openCrm(page, request);
  await call("post", "/crm/leads", { firstName: "Reda", phone: "0550112233", source: "FACEBOOK" });
  await call("post", "/crm/leads", { firstName: "Lamia", phone: "0550112244", source: "PHONE" });
  await page.goto("/crm");

  await column(page, "Nouvelles").locator('[data-lead="Reda"]').dragTo(column(page, "Contactées"));
  await expect(column(page, "Contactées").locator('[data-lead="Reda"]')).toBeVisible();
  // Dropped on "RDV pris", it still needs a date.
  await column(page, "Contactées").locator('[data-lead="Reda"]').dragTo(column(page, "RDV pris"));
  await expect(page.getByRole("dialog")).toContainText("Nouveau rendez-vous");
  await page.keyboard.press("Escape");

  // The same without a mouse.
  await page.getByRole("button", { name: "Déplacer la demande de Lamia" }).press("Enter");
  await page.getByRole("menuitem", { name: "Marquer comme perdue" }).press("Enter");
  await page.getByRole("button", { name: "Trop cher" }).click();
  await expect(page.locator('[data-lead="Lamia"]')).toHaveCount(0);

  await page.getByRole("link", { name: "Voir les demandes perdues" }).click();
  await expect(page.getByTestId("lost-leads").locator('[data-lead="Lamia"]')).toContainText("Trop cher");
  await page.getByRole("button", { name: "Ouvrir la demande de Lamia" }).click();
  await page.getByTestId("lead-panel").getByRole("button", { name: "Plus d'actions pour Lamia" }).click();
  await page.getByRole("menuitem", { name: "Rouvrir la demande" }).click();
  await expect(page.getByTestId("lead-panel")).toContainText("Contactée");
});

test("a request from a known patient uses the record", async ({ page, request }) => {
  const { patientId } = await openCrm(page, request);
  await page.goto("/crm");
  await page.getByRole("button", { name: "Nouvelle demande" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Téléphone", { exact: true }).first().fill("0555123456");
  await dialog.getByRole("button", { name: "Utiliser cette fiche" }).click();
  await expect(dialog.getByLabel("Prénom")).toHaveValue("Amina");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Ouvrir la demande de Amina Belkacem" }).click();
  await page.getByRole("link", { name: "Voir la fiche patient" }).click();
  await expect(page).toHaveURL(new RegExp(`/patients/${patientId}$`));
  await expect(page.getByTestId("patient-timeline")).toContainText("Demande reçue (Téléphone)");
});

test("patients who missed their visit are written to or given to reception", async ({ page, request }) => {
  const { call, slug } = await openCrm(page, request);
  const tomorrow = addDays(zonedDate(new Date(), TZ), 1);
  const [service] = await call("get", "/services");
  const [dentist] = await call("get", "/dentists");
  for (const [i, firstName] of ["Samir", "Lina", "Omar"].entries()) {
    const patient = await call("post", "/patients", {
      firstName,
      lastName: "Kaci",
      phone: `055500000${i}`,
      preferredChannel: "PHONE",
    });
    const visit = await call("post", "/appointments", {
      patientId: patient.id,
      serviceId: service.id,
      dentistId: dentist.id,
      startsAt: zonedTimeToUtc(tomorrow, 9 * 60 + i * 30, TZ).toISOString(),
    });
    await call("patch", `/appointments/${visit.id}/status`, { status: "NO_SHOW" });
  }

  await page.goto("/crm?tab=retour");
  const list = page.getByTestId("win-back");
  await expect(list.locator('[data-patient="Kaci"]')).toHaveCount(3);

  // Written to: the message carries the booking link, and the patient leaves the list.
  await list.getByRole("row", { name: /Samir/ }).getByRole("button", { name: "WhatsApp" }).click();
  const sent = await whatsappText(page, () => page.getByRole("link", { name: "Ouvrir WhatsApp" }).click());
  expect(sent.text).toContain("Bonjour Samir");
  expect(sent.text).toContain(`http://localhost:3000/book/${slug}`);
  await expect(list.locator('[data-patient="Kaci"]')).toHaveCount(2);
  await expect(page.getByRole("main")).toContainText("1 patient");

  // One does not want calls any more; the other goes to reception's list.
  await page.getByRole("button", { name: "Plus d'actions pour Omar Kaci" }).click();
  await page.getByRole("menuitem", { name: "Ne plus relancer" }).click();
  await expect(list.locator('[data-patient="Kaci"]')).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Tout sélectionner" }).check();
  await page.getByRole("button", { name: "Ajouter aux suivis" }).click();
  await expect(page.getByRole("status").filter({ hasText: "1 patient ajouté" })).toBeVisible();
  await page.getByRole("link", { name: "Ouvrir les suivis" }).click();
  await expect(page.getByTestId("follow-ups")).toContainText("Absent au dernier rendez-vous");
});

test("the CRM is locked on a plan without it", async ({ page }) => {
  await signUpClinic(page, "crm-locked", "solo");
  await page.goto("/crm");
  await expect(page.getByRole("heading", { name: "CRM", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nouvelle demande" })).toHaveCount(0);
  await expect(page.getByTestId("lead-board")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("one stage shows at a time and nothing scrolls sideways", async ({ page, request }) => {
    const { call } = await openCrm(page, request);
    await call("post", "/crm/leads", { firstName: "Reda", phone: "0550112233", source: "WALK_IN" });
    await page.goto("/crm");
    await expect(column(page, "Nouvelles").locator('[data-lead="Reda"]')).toBeVisible();
    const contacted = page.getByRole("button", { name: /Contactées/ });
    await contacted.click();
    await expect(contacted).toHaveAttribute("aria-pressed", "true");
    await expect(column(page, "Nouvelles")).toHaveCount(0);
    await expect(column(page, "Contactées")).toBeVisible();
    for (const tab of ["", "?tab=retour", "?tab=resultats"]) {
      await page.goto(`/crm${tab}`);
      await expect(page.getByRole("heading", { name: "CRM", level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        tab,
      ).toBe(0);
    }
  });
});
