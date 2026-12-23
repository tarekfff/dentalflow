import { expect, test } from "@playwright/test";
import { SCANNED, setWhatsapp, signUpClinic } from "./helpers";

test.setTimeout(90_000);

test("the owner links WhatsApp by QR code or number, sees an outage and disconnects", async ({ page, request }) => {
  await signUpClinic(page, "whatsapp");
  const cookie = (await page.context().cookies()).find((c) => c.httpOnly)!;
  const me = await request.get("http://localhost:4000/auth/me", {
    headers: { Authorization: `Bearer ${cookie.value}` },
  });
  const clinic = ((await me.json()) as { organization: { id: string } }).organization.id;

  await page.goto("/settings");
  await page.getByRole("link", { name: "WhatsApp", exact: true }).click();
  const panel = page.getByTestId("whatsapp");
  await expect(panel).toContainText("Non connecté");
  await panel.getByRole("button", { name: "Connecter WhatsApp" }).click();
  await expect(panel).toContainText("Connexion en cours");
  await expect(panel.getByAltText("Code QR à scanner avec WhatsApp")).toBeVisible();

  // By number instead.
  await panel.getByRole("button", { name: "Numéro et code" }).click();
  await panel.getByLabel("Numéro WhatsApp du cabinet").fill("0555 00 01 11");
  await panel.getByRole("button", { name: "Recevoir un code" }).click();
  await expect(page.getByTestId("pairing-code")).toHaveText("ABCD-1234");

  // The page notices by itself.
  await setWhatsapp(request, clinic, SCANNED);
  await expect(panel.getByText("Connecté", { exact: true })).toBeVisible();
  await expect(panel).toContainText("0555 00 01 11");
  await expect(page.getByTestId("whatsapp-banner")).toHaveCount(0);

  // The phone ends the link; the regular check runs every 30 seconds.
  await setWhatsapp(request, clinic, { status: "qr_ready", phone: null });
  const banner = page.getByTestId("whatsapp-banner");
  await expect(async () => {
    await page.goto("/patients");
    await expect(banner).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 45_000 });
  await banner.getByRole("link", { name: "Reconnecter" }).click();
  await panel.getByRole("button", { name: "Reconnecter WhatsApp" }).click();
  await expect(panel.getByAltText("Code QR à scanner avec WhatsApp")).toBeVisible();
  await setWhatsapp(request, clinic, SCANNED);
  await expect(panel.getByText("Connecté", { exact: true })).toBeVisible();
  await expect(banner).toHaveCount(0);

  await panel.getByRole("button", { name: "Déconnecter" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Déconnecter" }).click();
  await expect(panel).toContainText("Non connecté");
});
