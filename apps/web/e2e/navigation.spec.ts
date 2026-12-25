import { expect, test } from "@playwright/test";
import { seedClinic } from "./helpers";

test("the home page is public and leads to sign up and login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Comblez les trous de votre agenda",
  );
  await page.getByText("DentalFlow contient-il des dossiers médicaux").click();
  await expect(page.getByText("Le dossier clinique reste dans votre outil habituel.")).toBeVisible();

  await page.getByRole("link", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/login$/);
  const password = page.getByLabel("Mot de passe");
  await password.fill("password123");
  await page.getByRole("button", { name: "Afficher la saisie" }).click();
  await expect(password).toHaveAttribute("type", "text");

  await page.goto("/");
  await page.getByRole("link", { name: "Commencer mon essai gratuit" }).first().click();
  await expect(page).toHaveURL(/\/signup$/);
});

test("patients fill the first gaps of the day and the visitor fills the last ones", async ({ page }) => {
  await page.goto("/");
  const status = page.getByRole("status").first();
  await expect(status).toContainText("Omar réserve à 15:15. Il reste 2 trous", { timeout: 15_000 });

  const gaps = page.getByRole("button", { name: /^Combler le trou/ });
  await expect(gaps).toHaveCount(2);
  await gaps.first().click();
  await expect(status).toContainText("Il reste un trou");
  await gaps.first().focus();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Plus un seul trou. La journée est complète.");
  await expect(gaps).toHaveCount(0);
});

test("the home page hints at scrolling and brings each part in as it is reached", async ({ page }) => {
  await page.goto("/");
  const steps = page.locator("li[data-reveal]", { hasText: "Partagez votre page" });
  await expect(steps).toHaveAttribute("data-reveal", "hidden");
  await expect(steps).toHaveCSS("opacity", "0");

  const hint = page.getByRole("link", { name: "Faites défiler pour découvrir" });
  await expect(hint).toBeInViewport();
  await hint.click();
  await expect(page.getByRole("heading", { name: "Toute la semaine sur un seul écran" })).toBeInViewport();

  await steps.scrollIntoViewIfNeeded();
  await expect(steps).toHaveAttribute("data-reveal", "shown");
  await expect(steps).toHaveCSS("opacity", "1");
});

test("the home page stays still for people who prefer less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("heading", { name: "Partagez votre page" }).scrollIntoViewIfNeeded();
  await expect(page.locator('[data-reveal="hidden"], [data-reveal="shown"]')).toHaveCount(0);
});

test("the home page shows the WhatsApp message of each moment", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const chat = page.getByTestId("whatsapp-chat");
  await expect(chat).toContainText("Nous vous rappelons votre rendez-vous d'aujourd'hui.");

  await page.getByRole("radio", { name: /Dès la réservation/ }).check({ force: true });
  await expect(chat.getByRole("listitem")).toHaveCount(1);
  await expect(chat).toContainText("Votre rendez-vous est bien enregistré.");

  await page.getByRole("radio", { name: /Si le rendez-vous change/ }).check({ force: true });
  await expect(chat.getByRole("listitem")).toHaveCount(2);
  await expect(chat.getByRole("listitem").last()).toContainText("Votre rendez-vous a été déplacé.");
});

test("the WhatsApp messages play once, and stop when one is picked", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("whatsapp-chat").scrollIntoViewIfNeeded();
  await expect(page.getByRole("radio", { name: /Dès la réservation/ })).toBeChecked();
  await page.getByRole("radio", { name: /Si le rendez-vous change/ }).check({ force: true });
  await page.waitForTimeout(2500);
  await expect(page.getByRole("radio", { name: /Si le rendez-vous change/ })).toBeChecked();
});

test("the quick search finds a patient from any page", async ({ page, request, context }) => {
  const { token } = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/overview$/);
  const search = page.getByRole("searchbox", { name: "Recherche rapide" });
  await search.fill("belk");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/patients\?q=belk$/);
  await expect(page.getByTestId("patients")).toContainText("BELKACEM Amina");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the pricing card opens one plan at a time and fits the screen", async ({ page }) => {
    await page.goto("/");
    const clinique = page.getByTestId("plan-clinique");
    await expect(clinique.getByRole("list")).toBeHidden();
    await page.getByRole("button", { name: "Voir le plan Clinique" }).click();
    await expect(clinique.getByRole("list")).toBeVisible();
    await expect(page.getByTestId("plan-cabinet").getByRole("list")).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("the bottom bar moves between sections and no page scrolls sideways", async ({ page, request, context }) => {
    const { token } = await seedClinic(request);
    await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
    await page.goto("/overview");
    const bar = page.getByRole("navigation", { name: "Navigation principale" });
    const noOverflow = async (path: string) => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBe(0);
    };
    for (const [label, path] of [
      ["Agenda", "/appointments"],
      ["Patients", "/patients"],
      ["Suivis", "/follow-ups"],
      ["Accueil", "/overview"],
    ] as const) {
      await bar.getByRole("link", { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(bar.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
      await noOverflow(path);
    }
    // The other sections are one tap further.
    for (const [label, path] of [
      ["CRM", "/crm"],
      ["Stock", "/stock"],
      ["Finances", "/finances"],
      ["Paramètres", "/settings"],
    ] as const) {
      await bar.getByRole("button", { name: "Plus" }).click();
      const more = page.getByRole("dialog", { name: "Autres sections" });
      await more.getByRole("link", { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(more).toBeHidden();
      await noOverflow(path);
    }
  });
});

test("the clinic shares its booking page by link and QR code", async ({ page, request, context }) => {
  const { token, slug } = await seedClinic(request);
  await context.addCookies([{ name: "df_session", value: token, url: "http://localhost:3000" }]);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/overview");
  await page.getByRole("link", { name: "Partager" }).click();

  await expect(page.getByTestId("share-url")).toHaveText(`localhost:3000/book/${slug}`);
  await expect(page.getByRole("img", { name: "Code QR de la page de réservation" })).toBeVisible();
  await page.getByRole("button", { name: "Copier le lien" }).click();
  await expect(page.getByRole("button", { name: "Lien copié" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://localhost:3000/book/${slug}`);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le code QR" }).click();
  expect((await download).suggestedFilename()).toBe(`qr-${slug}.png`);
});
