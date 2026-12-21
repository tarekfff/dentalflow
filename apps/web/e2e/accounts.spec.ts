import { expect, test, type Page } from "@playwright/test";

// Runs against the dev database, so every run uses fresh emails.
const run = Date.now().toString(36);
const owner = { email: `owner-${run}@example.com`, password: "password123" };

async function signUp(page: Page) {
  await page.goto("/signup");
  await page.getByLabel("Nom du cabinet").fill(`Cabinet Test ${run}`);
  await page.getByLabel("Votre nom").fill("Yasmine Haddad");
  await page.getByLabel("E-mail").fill(owner.email);
  await page.getByLabel("Mot de passe").fill(owner.password);
  await page.getByRole("button", { name: "Créer le cabinet" }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

test.describe.configure({ mode: "serial" });

test("unauthenticated visitors are sent to the login page", async ({ page }) => {
  await page.goto("/patients");
  await expect(page).toHaveURL(/\/login\?next=%2Fpatients$/);
  await expect(page.getByText("Accédez à votre cabinet.")).toBeVisible();
});

test("sign up shows validation errors in French", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("E-mail").fill("pas-un-email");
  await page.getByLabel("Mot de passe").fill("court");
  await page.getByRole("button", { name: "Créer le cabinet" }).click();
  await expect(page.getByText("Adresse e-mail invalide")).toBeVisible();
  await expect(page.getByText("8 caractères minimum").first()).toBeVisible();
  await expect(page.getByText("Champ obligatoire").first()).toBeVisible();
});

test("an owner signs up, invites a receptionist who joins the clinic", async ({ page, browser }) => {
  await signUp(page);

  await expect(page.getByRole("heading", { name: "Bonjour, Yasmine Haddad" })).toBeVisible();
  await expect(page.getByTestId("clinic-name")).toHaveText(`Cabinet Test ${run}`);

  // Sidebar navigation.
  for (const [label, path] of [
    ["Rendez-vous", "/appointments"],
    ["Patients", "/patients"],
    ["Suivis", "/follow-ups"],
    ["Paramètres", "/settings"],
  ] as const) {
    await page.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }

  // Invite a receptionist. (Earlier pages stay in the DOM, hidden, so target
  // the invite form's own field.)
  const receptionist = `reception-${run}@example.com`;
  await page.locator("#invite-email").fill(receptionist);
  await page.getByLabel("Rôle").selectOption("RECEPTIONIST");
  await page.getByRole("button", { name: "Envoyer l'invitation" }).click();
  const link = await page.getByTestId("invite-link").inputValue();
  expect(link).toMatch(/\/invite\/[\w-]+$/);
  await expect(page.getByTestId("invitations")).toContainText(receptionist);

  // The receptionist accepts in a separate browser session.
  const other = await browser.newContext();
  const invitee = await other.newPage();
  await invitee.goto(new URL(link).pathname);
  await expect(invitee.getByText(`Rejoindre Cabinet Test ${run}`)).toBeVisible();
  await invitee.getByLabel("Votre nom").fill("Amina Belkacem");
  await invitee.getByLabel("Mot de passe").fill("password456");
  await invitee.getByRole("button", { name: "Rejoindre le cabinet" }).click();
  await expect(invitee).toHaveURL(/\/overview$/);
  await expect(invitee.getByRole("heading", { name: "Bonjour, Amina Belkacem" })).toBeVisible();

  // Receptionists see the team but cannot invite.
  await invitee.goto("/settings");
  await expect(invitee.getByTestId("members")).toContainText("Yasmine Haddad");
  await expect(invitee.getByText("Inviter un membre")).toHaveCount(0);
  await other.close();

  // The owner now sees both members.
  await page.reload();
  await expect(page.getByTestId("members")).toContainText("Amina Belkacem");
});

test("log out, then log in again", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(owner.email);
  await page.getByLabel("Mot de passe").fill("wrong-password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();

  await page.getByLabel("Mot de passe").fill(owner.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/overview$/);

  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login/);
});
