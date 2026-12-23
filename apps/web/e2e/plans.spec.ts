import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";
import type { AdminOfferDto } from "@dentalflow/validation";
import { seedClinic, signUpClinic } from "./helpers";

// The plans are shared by every clinic, so tests that read or change them run one after the other.
test.describe.configure({ mode: "serial" });

const API = "http://localhost:4000";
const DAY_MS = 86_400_000;

const useSession = (context: BrowserContext, token: string) =>
  context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);

let admin: { token: string; email: string };
let before: AdminOfferDto;

const adminCall = async (request: APIRequestContext, method: "get" | "put", path: string, data?: unknown) => {
  const res = await request[method](`${API}/admin${path}`, {
    headers: { Authorization: `Bearer ${admin.token}` },
    data,
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return res.json();
};

test.beforeAll(async ({ request }) => {
  const email = `admin-${Date.now().toString(36)}@example.com`;
  const res = await request.post(`${API}/auth/signup`, {
    data: { clinicName: "DentalFlow", name: "Admin", email, password: "password123" },
  });
  admin = { token: ((await res.json()) as { accessToken: string }).accessToken, email };
  execFileSync("pnpm", ["admin:grant", email], { cwd: path.resolve(process.cwd(), "../..") });
  before = await adminCall(request, "get", "/offer");
});

test.afterAll(async ({ request }) => {
  for (const { id, ...plan } of before.plans) await adminCall(request, "put", `/plans/${id}`, plan);
  await adminCall(request, "put", "/settings", before.settings);
});

test("the pricing card points to the plan that covers the clinic's dentists", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Tarifs" }).click();
  const solo = page.getByTestId("plan-solo");
  const cabinet = page.getByTestId("plan-cabinet");
  const clinique = page.getByTestId("plan-clinique");
  await expect(cabinet).toHaveAttribute("data-chosen", "true");
  await expect(cabinet).toContainText(/4\s500\sDA\s*par mois/);

  for (const [dentists, plan] of [
    ["1 dentiste", solo],
    ["3 dentistes", cabinet],
    ["4 dentistes", clinique],
    ["6 dentistes ou plus", clinique],
  ] as const) {
    await page.getByRole("radio", { name: dentists, exact: true }).check({ force: true });
    await expect(plan).toHaveAttribute("data-chosen", "true");
    await expect(page.locator('[data-chosen="true"]')).toHaveCount(1);
  }

  await page.getByRole("radio", { name: "Par an, 2 mois offerts" }).check({ force: true });
  await expect(solo).toContainText(/25\s000\sDA\s*par an/);
  await expect(solo).toContainText(/au lieu de 30\s000\sDA/);

  await clinique.getByRole("link", { name: "Essayer 30 jours le plan Clinique" }).click();
  await expect(page).toHaveURL(/\/signup\?plan=clinique$/);
  await expect(page.getByLabel("Plan", { exact: true })).toHaveValue("clinique");
});

test("a locked page opens the upgrade window, and changing plan in the trial unlocks it", async ({ page }) => {
  await signUpClinic(page, "upgrade", "solo");
  await expect(page.getByTestId("locked-STATISTICS")).toBeVisible();

  await page.getByRole("link", { name: "Finances" }).first().click();
  const upgrade = page.getByTestId("upgrade");
  await expect(upgrade).toContainText("Voyez ce que rapportent vos visites");
  await expect(upgrade).toContainText("Compris dans le plan Clinique");
  await expect(upgrade).toContainText(/6\s500\sDA/);
  await upgrade.getByRole("button", { name: "Passer au plan Clinique" }).click();
  await expect(upgrade).toContainText("Vous avez maintenant le plan Clinique.");
  await upgrade.getByRole("button", { name: "Terminé" }).click();
  await expect(upgrade).toBeHidden();
  await expect(page.getByTestId("locked-FINANCE")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Finances", level: 1 })).toBeVisible();

  await page.goto("/settings/plan");
  await expect(page.getByTestId("current-plan")).toContainText("Plan Clinique");
  await expect(page.getByTestId("current-plan")).toContainText("Essai gratuit jusqu'au");
});

test("the plan limits dentists, and stops a dentist's account from a form", async ({ page }) => {
  await signUpClinic(page, "limits", "solo");
  await page.goto("/settings/dentists");
  await page.getByRole("button", { name: "Ajouter un dentiste" }).click();
  await page.getByLabel("Nom affiché").fill("Dr Benali");
  // Solo has no login for each dentist: trying it opens the window over the form.
  await page.getByRole("radio").and(page.locator("[value=create]")).check();
  await page.getByLabel("E-mail").fill("benali@example.com");
  await page.getByRole("dialog").locator("button[type=submit]").click();
  const upgrade = page.getByTestId("upgrade");
  await expect(upgrade).toContainText("Donnez un accès à chaque dentiste");
  await expect(upgrade).toContainText("Compris dans le plan Cabinet");
  await upgrade.getByRole("button", { name: "Plus tard" }).click();
  // The form is still there, with what was typed.
  await expect(page.getByLabel("Nom affiché")).toHaveValue("Dr Benali");
  await page.getByRole("radio").and(page.locator("[value=none]")).check();
  await page.getByRole("dialog").locator("button[type=submit]").click();
  await expect(page.getByTestId("dentists")).toContainText("Dr Benali");

  await page.getByRole("button", { name: "Ajouter un dentiste" }).click();
  await expect(upgrade).toContainText("Votre plan s'arrête à 1 dentiste.");
  await expect(upgrade).toContainText("Compris dans le plan Cabinet");
});

test("once the plan is over the clinic only reads, asks for a plan, and the admin gives it", async ({
  page,
  context,
  request,
  browser,
}) => {
  const clinic = await seedClinic(request);
  await adminCall(request, "put", `/clinics/${clinic.organizationId}/subscription`, {
    planId: "cabinet",
    status: "TRIAL",
    endsAt: new Date(Date.now() - DAY_MS).toISOString(),
  });
  await page.goto(`/book/${clinic.slug}`);
  await expect(page.getByText("ne prend pas de rendez-vous en ligne pour le moment")).toBeVisible();

  await useSession(context, clinic.token);
  await page.goto("/patients");
  await expect(page.getByTestId("plan-banner")).toContainText("Votre essai s'est terminé le");
  await expect(page.getByText("Belkacem").first()).toBeVisible();
  const upgrade = page.getByTestId("upgrade");
  await page.getByRole("button", { name: "Nouveau patient" }).click();
  await expect(upgrade).toContainText("Il faut un plan pour continuer");
  await upgrade.getByRole("button", { name: "Plus tard" }).click();
  // An action without a form is stopped the same way.
  await page.goto(`/patients/${clinic.patientId}`);
  await page.getByRole("button", { name: "Archiver" }).click();
  await expect(upgrade).toContainText("Il faut un plan pour continuer");
  await upgrade.getByRole("button", { name: "Demander le plan Cabinet" }).click();
  await expect(upgrade).toContainText("Vous avez demandé le plan Cabinet.");

  const adminContext = await browser.newContext();
  await useSession(adminContext, admin.token);
  const adminPage = await adminContext.newPage();
  await adminPage.goto(`/admin?filter=requests&q=${clinic.slug.replace("cabinet-", "")}`);
  const row = adminPage.getByTestId("clinics").getByRole("row").nth(1);
  await expect(row).toContainText("Demande le plan Cabinet");
  await row.getByRole("button", { name: /^Gérer/ }).click();
  await expect(adminPage.getByLabel("État")).toHaveValue("ACTIVE");
  await expect(adminPage.getByLabel("Payé jusqu'au")).not.toHaveValue("");
  await adminPage.getByRole("button", { name: "Enregistrer" }).click();
  await expect(adminPage.getByRole("dialog")).toBeHidden();
  await adminContext.close();

  await page.goto("/patients");
  await expect(page.getByTestId("plan-banner")).toBeHidden();
  await page.getByRole("button", { name: "Nouveau patient" }).click();
  await expect(page.getByRole("dialog").getByLabel("Prénom")).toBeVisible();
});

test("the admin changes a price, a plan and the trial, and everyone sees it at once", async ({
  page,
  context,
  request,
  browser,
}) => {
  const clinic = await seedClinicWithoutDentists(request);
  const visitor = await (await browser.newContext()).newPage();
  await useSession(context, admin.token);

  await page.goto("/overview");
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Administration" }).click();
  await page.getByRole("link", { name: "Plans et essai" }).click();
  const solo = page.getByTestId("edit-solo");
  await solo.getByLabel("Prix par mois (DA)").fill("2900");
  await solo.getByLabel("Dentistes maximum").fill("2");
  await solo.getByLabel("Statistiques").click();
  await solo.getByRole("button", { name: "Enregistrer" }).click();
  await expect(solo.getByRole("button", { name: "Enregistré" })).toBeVisible();
  const offer = page.getByTestId("edit-offer");
  await offer.getByLabel("Durée de l'essai (jours)").fill("45");
  await offer.getByRole("button", { name: "Enregistrer" }).click();
  await expect(offer.getByRole("button", { name: "Enregistré" })).toBeVisible();

  await visitor.goto("/");
  await expect(visitor.getByTestId("plan-solo")).toContainText(/2\s900\sDA/);
  await expect(visitor.getByTestId("plan-solo")).toContainText("Jusqu'à 2 dentistes");
  await expect(visitor.getByTestId("plan-solo")).toContainText("Statistiques");
  await expect(visitor.locator("#tarifs")).toContainText("45 jours gratuits");

  await useSession(visitor.context(), clinic);
  await visitor.goto("/overview");
  await expect(visitor.getByTestId("activity")).toBeVisible();
  await visitor.goto("/settings/plan");
  await expect(visitor.getByTestId("choose-solo")).toContainText(/2\s900\sDA/);
  await visitor.context().close();
});

test("the administration does not exist for anyone else", async ({ page }) => {
  await signUpClinic(page, "no-admin");
  await page.getByTestId("user-menu").click();
  await expect(page.getByRole("menuitem", { name: "Se déconnecter" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Administration" })).toBeHidden();
  await page.goto("/admin/plans");
  await expect(page.getByTestId("edit-solo")).toBeHidden();
  await expect(page.getByText("404")).toBeVisible();
});

/** On the Solo plan. Returns the owner's token. */
async function seedClinicWithoutDentists(request: APIRequestContext): Promise<string> {
  const res = await request.post(`${API}/auth/signup`, {
    data: {
      clinicName: "Cabinet Solo",
      name: "Yasmine Haddad",
      email: `solo-${Date.now().toString(36)}@example.com`,
      password: "password123",
      plan: "solo",
    },
  });
  return ((await res.json()) as { accessToken: string }).accessToken;
}
