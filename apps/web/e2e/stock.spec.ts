import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { addDays, zonedDate, zonedTimeToUtc } from "@dentalflow/validation";
import { seedClinic } from "./helpers";

const API = "http://localhost:4000";
const TZ = "Africa/Algiers";

async function openStock(page: Page, request: APIRequestContext, plan?: string) {
  const clinic = await seedClinic(request, plan);
  await page.context().addCookies([{ name: "df_session", value: clinic.token, url: "http://localhost:3000" }]);
  const call = async (method: "get" | "post" | "put" | "patch", path: string, data?: unknown) => {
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

const product = (page: Page, name: string) => page.getByTestId("stock-items").locator(`[data-product="${name}"]`);

const GLOVES = { name: "Gants nitrile M", category: "PROTECTION", unit: "paire", packSize: 50, minQuantity: 100 };

test("an empty stock starts from a list, then products go out and come in", async ({ page, request }) => {
  await openStock(page, request);
  await page.goto("/overview");
  await page.getByRole("link", { name: "Stock" }).click();
  const starter = page.getByTestId("stock-starter");
  await starter.getByRole("checkbox", { name: /Fil de suture/ }).uncheck();
  await starter.getByLabel("Quantité en stock : Gants nitrile").fill("120");
  await starter.getByRole("button", { name: "Ajouter 13 produits" }).click();

  const gloves = product(page, "Gants nitrile");
  await expect(gloves).toContainText("120 paires");
  await expect(gloves).toContainText("Suffisant");
  await expect(product(page, "Fil de suture")).toHaveCount(0);
  await expect(product(page, "Composite")).toContainText("Épuisé");

  await gloves.getByRole("button", { name: "Sortir du stock : Gants nitrile" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Quantité utilisée").fill("130");
  await expect(dialog).toContainText("Il n'en reste que 120.");
  await expect(dialog.getByRole("button", { name: "Sortir" })).toBeDisabled();
  await dialog.getByLabel("Quantité utilisée").fill("30");
  await expect(dialog).toContainText("Il restera 90 paires.");
  await dialog.getByRole("button", { name: "Sortir" }).click();
  await expect(dialog).toBeHidden();
  await expect(gloves).toContainText("Bientôt épuisé");

  // Deliveries are counted in boxes.
  await gloves.getByRole("button", { name: "Entrer en stock : Gants nitrile" }).click();
  await dialog.getByLabel("Boîtes reçues").fill("2");
  await expect(dialog).toContainText("Soit 100 paires. Vous en aurez 190 paires.");
  await dialog.getByLabel("Date de péremption (facultatif)").fill(addDays(zonedDate(new Date(), TZ), 20));
  await dialog.getByLabel("Numéro de lot (facultatif)").fill("L42");
  await dialog.getByRole("button", { name: "Entrer", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(gloves).toContainText("190 paires");
  await expect(gloves).toContainText("Périme le");

  await gloves.getByRole("link", { name: "Gants nitrile" }).click();
  await expect(page.getByTestId("stock-lots")).toContainText(/Lot\sL42/);
  await expect(page.getByTestId("stock-lots").getByText("Bientôt périmé")).toBeVisible();
  await expect(page.getByTestId("stock-movements")).toContainText("−30");
  await expect(page.getByTestId("stock-movements")).toContainText("+100");
});

test("what runs low is ordered from its supplier by WhatsApp and received", async ({ page, request }) => {
  const { call } = await openStock(page, request);
  await page.goto("/stock");
  await page.getByRole("button", { name: "Fournisseurs" }).click();
  await page.getByRole("button", { name: "Ajouter un fournisseur" }).click();
  await page.getByLabel("Nom", { exact: true }).fill("Dentaire du Centre");
  await page.getByLabel("Téléphone (facultatif)").fill("0550 10 20 30");
  await page.getByRole("button", { name: "Enregistrer le fournisseur" }).click();
  await expect(page.getByRole("dialog")).toContainText("0550 10 20 30");
  const [supplier] = await call("get", "/stock/suppliers");
  await call("post", "/stock/items", { ...GLOVES, quantity: 20, packPrice: 900, supplierId: supplier.id });

  await page.goto("/overview");
  await page.getByTestId("to-do").getByRole("link", { name: /1 produit à commander/ }).click();
  const order = page.getByTestId("to-order").locator('[data-supplier="Dentaire du Centre"]');
  await order.getByLabel("Boîtes à commander : Gants nitrile M").fill("3");
  await expect(order).toContainText(/Environ 2\s700\sDA/);

  await page.context().route(/wa\.me|whatsapp\.com/, (route) => route.fulfill({ body: "WhatsApp" }));
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    order.getByRole("link", { name: "Commander par WhatsApp" }).click(),
  ]);
  await tab.waitForLoadState();
  const url = new URL(tab.url());
  await tab.close();
  expect(url.pathname).toBe("/213550102030");
  expect(url.searchParams.get("text")).toContain("3 boîtes de 50 : Gants nitrile M");

  // Ordered: no longer in the list, and one box is missing on delivery.
  await expect(page.getByTestId("to-order")).toContainText("Rien à commander.");
  await page.getByTestId("orders-waiting").getByRole("button", { name: "J'ai reçu la commande" }).click();
  await page.getByLabel("Boîtes reçues : Gants nitrile M").fill("2");
  await page.getByRole("button", { name: "Entrer en stock" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: "Produits", exact: true }).click();
  await expect(product(page, "Gants nitrile M")).toContainText("120 paires");
});

test("a completed visit takes its products out of the stock", async ({ page, request }) => {
  const { call, patientId } = await openStock(page, request);
  await call("post", "/stock/items", { ...GLOVES, quantity: 200, packPrice: 1000 });
  await page.goto("/stock?tab=soins");
  await page.getByRole("button", { name: "Régler les produits : Détartrage" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Ajouter un produit…").selectOption({ label: "Gants nitrile M" });
  await dialog.getByLabel("Quantité par visite : Gants nitrile M").fill("2");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-treatment="Détartrage"]')).toContainText("2 × Gants nitrile M");
  await expect(page.locator('[data-treatment="Détartrage"]')).toContainText(/40\sDA de matériel par visite/);

  const [service] = await call("get", "/services");
  const [dentist] = await call("get", "/dentists");
  const visit = await call("post", "/appointments", {
    patientId,
    serviceId: service.id,
    dentistId: dentist.id,
    startsAt: zonedTimeToUtc(addDays(zonedDate(new Date(), TZ), 1), 9 * 60, TZ).toISOString(),
  });
  for (const status of ["ARRIVED", "COMPLETED"]) {
    await call("patch", `/appointments/${visit.id}/status`, { status });
  }

  await page.goto("/stock");
  await expect(product(page, "Gants nitrile M")).toContainText("198 paires");
  await product(page, "Gants nitrile M").getByRole("link", { name: "Gants nitrile M" }).click();
  await expect(page.getByTestId("stock-movements")).toContainText("Détartrage, Amina Belkacem");
});

test("a count corrects the stock, and only what was counted", async ({ page, request }) => {
  const { call } = await openStock(page, request);
  await call("post", "/stock/items", { ...GLOVES, quantity: 200 });
  await call("post", "/stock/items", { ...GLOVES, name: "Masques", unit: "masque", quantity: 150 });
  await page.goto("/stock");
  await page.getByRole("link", { name: "Faire l'inventaire" }).click();
  await page.getByLabel("Quantité comptée : Gants nitrile M").fill("188");
  await expect(page.getByText("−12")).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer 1 produit" }).click();
  await expect(page).toHaveURL(/\/stock$/);
  await expect(product(page, "Gants nitrile M")).toContainText("188 paires");
  await expect(product(page, "Masques")).toContainText("150 masques");
});

test("the stock is locked on a plan without it", async ({ page, request }) => {
  await openStock(page, request, "cabinet");
  await page.goto("/stock");
  await expect(page.getByRole("heading", { name: "Stock", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nouveau produit" })).toHaveCount(0);
  await expect(page.getByTestId("stock-starter")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("every stock page fits the screen", async ({ page, request }) => {
    const { call } = await openStock(page, request);
    const item = await call("post", "/stock/items", { ...GLOVES, quantity: 20 });
    const [service] = await call("get", "/services");
    await call("put", `/stock/treatments/${service.id}`, { items: [{ itemId: item.id, quantity: 1 }] });
    for (const path of ["/stock", "/stock?tab=commander", "/stock?tab=soins", "/stock/count", `/stock/${item.id}`]) {
      await page.goto(path);
      await expect(page.getByText("Gants nitrile M").first()).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        path,
      ).toBe(0);
    }
  });
});
