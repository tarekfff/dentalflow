import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Signs up a fresh clinic (tests run against the dev database). */
export async function signUpClinic(page: Page, prefix: string, plan = "clinique") {
  const run = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const owner = {
    clinic: `Cabinet ${run}`,
    name: "Yasmine Haddad",
    email: `owner-${run}@example.com`,
    password: "password123",
  };
  await page.goto(`/signup?plan=${plan}`);
  await page.getByLabel("Nom du cabinet").fill(owner.clinic);
  await page.getByLabel("Votre nom").fill(owner.name);
  await page.getByLabel("E-mail").fill(owner.email);
  await page.getByLabel("Mot de passe").fill(owner.password);
  await page.getByRole("button", { name: "Créer le cabinet" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  return { run, ...owner };
}

const API = "http://localhost:4000";

/** A clinic with two dentists (8:00–18:00 every day), one service and one patient, set up through the API. */
export async function seedClinic(request: APIRequestContext, plan = "clinique") {
  const run = `seed-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const signup = await request.post(`${API}/auth/signup`, {
    data: { clinicName: `Cabinet ${run}`, name: "Yasmine Haddad", email: `owner-${run}@example.com`, password: "password123", plan },
  });
  expect(signup.ok()).toBeTruthy();
  const { accessToken, user } = (await signup.json()) as {
    accessToken: string;
    user: { organization: { id: string; slug: string } };
  };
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
  const patient = await post("/patients", { firstName: "Amina", lastName: "Belkacem", phone: "0555123456", preferredChannel: "PHONE" });
  return { token: accessToken, patientId: patient.id as string, slug: user.organization.slug, organizationId: user.organization.id };
}

/** Changes a clinic's session in the WhatsApp stand-in, like its phone would. */
export async function setWhatsapp(request: APIRequestContext, organizationId: string, change: object) {
  const res = await request.post(`http://127.0.0.1:2799/_test/sessions/clinic-${organizationId}`, { data: change });
  expect(res.ok()).toBeTruthy();
}

export const SCANNED = { status: "ready", phone: "213555000111", pushName: "Accueil", engineLoaded: true };

/** Links a clinic's WhatsApp through the API. */
export async function linkWhatsapp(request: APIRequestContext, token: string, organizationId: string) {
  const headers = { Authorization: `Bearer ${token}` };
  expect((await request.post(`${API}/whatsapp/connect`, { headers })).ok()).toBeTruthy();
  await setWhatsapp(request, organizationId, SCANNED);
  await expect
    .poll(async () => (await (await request.get(`${API}/whatsapp/link`, { headers })).json()).state)
    .toBe("CONNECTED");
}

export type AdminCall = Awaited<ReturnType<typeof createAdmin>>["adminCall"];

/** An account with access to /admin, and a way to call the admin API with it. */
export async function createAdmin(request: APIRequestContext) {
  const email = `admin-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const signup = await request.post(`${API}/auth/signup`, {
    data: { clinicName: "DentalFlow", name: "Admin", email, password: "password123" },
  });
  const token = ((await signup.json()) as { accessToken: string }).accessToken;
  execFileSync("pnpm", ["admin:grant", email], { cwd: path.resolve(process.cwd(), "../..") });

  const adminCall = async (request: APIRequestContext, method: "get" | "put", path: string, data?: unknown) => {
    const res = await request[method](`${API}/admin${path}`, { headers: { Authorization: `Bearer ${token}` }, data });
    expect(res.ok(), await res.text()).toBeTruthy();
    return res.json();
  };
  return { admin: { token, email }, adminCall };
}
