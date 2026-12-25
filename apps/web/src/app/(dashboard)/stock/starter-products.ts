import type { CreateStockItemInput } from "@dentalflow/validation";

/** Products nearly every dental clinic buys, to start without typing. */
export const STARTER_PRODUCTS: (Pick<CreateStockItemInput, "name" | "category" | "unit"> & {
  packSize: number;
  minQuantity: number;
})[] = [
  { name: "Gants nitrile", category: "PROTECTION", unit: "paire", packSize: 50, minQuantity: 100 },
  { name: "Masques chirurgicaux", category: "PROTECTION", unit: "masque", packSize: 50, minQuantity: 50 },
  { name: "Gobelets jetables", category: "HYGIENE", unit: "gobelet", packSize: 100, minQuantity: 100 },
  { name: "Bavoirs patients", category: "HYGIENE", unit: "bavoir", packSize: 100, minQuantity: 100 },
  { name: "Canules d'aspiration", category: "HYGIENE", unit: "canule", packSize: 100, minQuantity: 100 },
  { name: "Rouleaux de coton", category: "HYGIENE", unit: "rouleau", packSize: 300, minQuantity: 300 },
  { name: "Désinfectant de surfaces", category: "HYGIENE", unit: "bidon", packSize: 1, minQuantity: 2 },
  { name: "Gaines de stérilisation", category: "HYGIENE", unit: "sachet", packSize: 200, minQuantity: 100 },
  { name: "Anesthésique en carpules", category: "ANESTHESIA", unit: "carpule", packSize: 50, minQuantity: 50 },
  { name: "Aiguilles dentaires", category: "ANESTHESIA", unit: "aiguille", packSize: 100, minQuantity: 50 },
  { name: "Composite", category: "RESTORATION", unit: "seringue", packSize: 1, minQuantity: 2 },
  { name: "Adhésif", category: "RESTORATION", unit: "flacon", packSize: 1, minQuantity: 1 },
  { name: "Compresses stériles", category: "SURGERY", unit: "compresse", packSize: 100, minQuantity: 100 },
  { name: "Fil de suture", category: "SURGERY", unit: "sachet", packSize: 12, minQuantity: 6 },
];
