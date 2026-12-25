-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('PHONE', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'REFERRAL', 'WALK_IN', 'WEBSITE', 'OTHER');

-- CreateEnum
CREATE TYPE "LeadStage" AS ENUM ('NEW', 'CONTACTED', 'BOOKED', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "LostReason" AS ENUM ('PRICE', 'NO_ANSWER', 'ELSEWHERE', 'NOT_INTERESTED', 'OTHER');

-- CreateEnum
CREATE TYPE "InteractionKind" AS ENUM ('NOTE', 'CALL', 'NO_ANSWER', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "StockCategory" AS ENUM ('PROTECTION', 'HYGIENE', 'ANESTHESIA', 'RESTORATION', 'ENDODONTICS', 'PROSTHETICS', 'SURGERY', 'ORTHODONTICS', 'INSTRUMENTS', 'OTHER');

-- CreateEnum
CREATE TYPE "StockMovementKind" AS ENUM ('RECEIVED', 'USED', 'LOST', 'COUNTED');

-- CreateEnum
CREATE TYPE "StockOrderStatus" AS ENUM ('ORDERED', 'RECEIVED', 'CANCELLED');

-- AlterTable
ALTER TABLE "FollowUpTask" ADD COLUMN     "winBack" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "recallOptOut" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Lead" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "patientId" UUID,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "phone" TEXT NOT NULL,
    "source" "LeadSource" NOT NULL,
    "stage" "LeadStage" NOT NULL DEFAULT 'NEW',
    "serviceId" UUID,
    "note" TEXT,
    "nextActionOn" DATE,
    "appointmentId" UUID,
    "lostReason" "LostReason",
    "contactAttempts" INTEGER NOT NULL DEFAULT 0,
    "lastContactedAt" TIMESTAMP(3),
    "stageChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Interaction" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "patientId" UUID,
    "leadId" UUID,
    "kind" "InteractionKind" NOT NULL,
    "note" TEXT,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Interaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockItem" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "supplierId" UUID,
    "name" TEXT NOT NULL,
    "category" "StockCategory" NOT NULL DEFAULT 'OTHER',
    "unit" TEXT NOT NULL,
    "packSize" INTEGER NOT NULL DEFAULT 1,
    "packPrice" INTEGER,
    "minQuantity" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLot" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "expiresOn" DATE,
    "lotNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "lotId" UUID,
    "kind" "StockMovementKind" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "cost" INTEGER,
    "note" TEXT,
    "appointmentId" UUID,
    "orderId" UUID,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockOrder" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "supplierId" UUID,
    "status" "StockOrderStatus" NOT NULL DEFAULT 'ORDERED',
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "StockOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockOrderLine" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "packs" INTEGER NOT NULL,
    "packSize" INTEGER NOT NULL,
    "receivedPacks" INTEGER,

    CONSTRAINT "StockOrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreatmentSupply" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "TreatmentSupply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_appointmentId_key" ON "Lead"("appointmentId");

-- CreateIndex
CREATE INDEX "Lead_organizationId_stage_stageChangedAt_idx" ON "Lead"("organizationId", "stage", "stageChangedAt");

-- CreateIndex
CREATE INDEX "Lead_organizationId_createdAt_idx" ON "Lead"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_patientId_idx" ON "Lead"("patientId");

-- CreateIndex
CREATE INDEX "Interaction_organizationId_idx" ON "Interaction"("organizationId");

-- CreateIndex
CREATE INDEX "Interaction_patientId_createdAt_idx" ON "Interaction"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "Interaction_leadId_createdAt_idx" ON "Interaction"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "Supplier_organizationId_idx" ON "Supplier"("organizationId");

-- CreateIndex
CREATE INDEX "StockItem_organizationId_name_idx" ON "StockItem"("organizationId", "name");

-- CreateIndex
CREATE INDEX "StockLot_organizationId_idx" ON "StockLot"("organizationId");

-- CreateIndex
CREATE INDEX "StockLot_itemId_expiresOn_idx" ON "StockLot"("itemId", "expiresOn");

-- CreateIndex
CREATE INDEX "StockMovement_organizationId_createdAt_idx" ON "StockMovement"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "StockMovement_itemId_createdAt_idx" ON "StockMovement"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "StockMovement_appointmentId_idx" ON "StockMovement"("appointmentId");

-- CreateIndex
CREATE INDEX "StockOrder_organizationId_status_createdAt_idx" ON "StockOrder"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "StockOrderLine_organizationId_idx" ON "StockOrderLine"("organizationId");

-- CreateIndex
CREATE INDEX "StockOrderLine_itemId_idx" ON "StockOrderLine"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "StockOrderLine_orderId_itemId_key" ON "StockOrderLine"("orderId", "itemId");

-- CreateIndex
CREATE INDEX "TreatmentSupply_organizationId_idx" ON "TreatmentSupply"("organizationId");

-- CreateIndex
CREATE INDEX "TreatmentSupply_itemId_idx" ON "TreatmentSupply"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "TreatmentSupply_serviceId_itemId_key" ON "TreatmentSupply"("serviceId", "itemId");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "StockLot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "StockOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockOrder" ADD CONSTRAINT "StockOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockOrder" ADD CONSTRAINT "StockOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockOrder" ADD CONSTRAINT "StockOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockOrderLine" ADD CONSTRAINT "StockOrderLine_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockOrderLine" ADD CONSTRAINT "StockOrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "StockOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockOrderLine" ADD CONSTRAINT "StockOrderLine_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentSupply" ADD CONSTRAINT "TreatmentSupply_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentSupply" ADD CONSTRAINT "TreatmentSupply_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentSupply" ADD CONSTRAINT "TreatmentSupply_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only a request that is booked, or whose person came, points to a visit.
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_booked_link" CHECK ("appointmentId" IS NULL OR "stage" IN ('BOOKED', 'WON'));
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_lost_reason" CHECK ("lostReason" IS NULL OR "stage" = 'LOST');
-- An interaction is about someone.
ALTER TABLE "Interaction" ADD CONSTRAINT "Interaction_about" CHECK ("patientId" IS NOT NULL OR "leadId" IS NOT NULL);
-- The stock never goes below zero, whatever two people do at the same time.
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_not_negative" CHECK ("quantity" >= 0);
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_sizes" CHECK ("packSize" >= 1 AND "minQuantity" >= 0 AND ("packPrice" IS NULL OR "packPrice" >= 0));
ALTER TABLE "StockOrderLine" ADD CONSTRAINT "StockOrderLine_packs" CHECK ("packs" >= 1 AND "packSize" >= 1 AND ("receivedPacks" IS NULL OR "receivedPacks" >= 0));
ALTER TABLE "TreatmentSupply" ADD CONSTRAINT "TreatmentSupply_quantity" CHECK ("quantity" >= 1);

-- Where the new features start. The platform admin changes it from /admin.
UPDATE "Plan" SET "features" = array_append("features", 'CRM') WHERE "id" IN ('cabinet', 'clinique') AND NOT 'CRM' = ANY("features");
UPDATE "Plan" SET "features" = array_append("features", 'STOCK') WHERE "id" = 'clinique' AND NOT 'STOCK' = ANY("features");
