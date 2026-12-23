-- CreateEnum
CREATE TYPE "PlanFeature" AS ENUM ('ONLINE_BOOKING', 'FOLLOW_UPS', 'EMAIL_REMINDERS', 'WHATSAPP', 'DENTIST_ACCOUNTS', 'STATISTICS', 'FINANCE');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('TRIAL', 'ACTIVE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "platformAdmin" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "monthlyPrice" INTEGER NOT NULL,
    "maxDentists" INTEGER,
    "maxReceptionists" INTEGER,
    "features" "PlanFeature"[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "trialEnabled" BOOLEAN NOT NULL DEFAULT true,
    "trialDays" INTEGER NOT NULL DEFAULT 30,
    "yearlyFreeMonths" INTEGER NOT NULL DEFAULT 2,
    "comingSoon" "PlanFeature"[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- The offer to start with. The platform admin changes it from /admin.
INSERT INTO "Plan" ("id", "position", "name", "monthlyPrice", "maxDentists", "features", "updatedAt") VALUES
    ('solo', 1, 'Solo', 2500, 1, '{ONLINE_BOOKING,FOLLOW_UPS,EMAIL_REMINDERS,WHATSAPP}', CURRENT_TIMESTAMP),
    ('cabinet', 2, 'Cabinet', 4500, 3, '{ONLINE_BOOKING,FOLLOW_UPS,EMAIL_REMINDERS,WHATSAPP,DENTIST_ACCOUNTS,STATISTICS}', CURRENT_TIMESTAMP),
    ('clinique', 3, 'Clinique', 6500, NULL, '{ONLINE_BOOKING,FOLLOW_UPS,EMAIL_REMINDERS,WHATSAPP,DENTIST_ACCOUNTS,STATISTICS,FINANCE}', CURRENT_TIMESTAMP);

INSERT INTO "PlatformSettings" ("id", "comingSoon", "updatedAt") VALUES (1, '{WHATSAPP}', CURRENT_TIMESTAMP);

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "planEndsAt" TIMESTAMP(3),
ADD COLUMN     "planId" TEXT,
ADD COLUMN     "planStatus" "PlanStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "requestedAt" TIMESTAMP(3),
ADD COLUMN     "requestedPlanId" TEXT;

-- Clinics from before the plans keep everything they had, without an end.
UPDATE "Organization" SET "planId" = 'clinique';
ALTER TABLE "Organization" ALTER COLUMN "planId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Organization_planId_idx" ON "Organization"("planId");

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_requestedPlanId_fkey" FOREIGN KEY ("requestedPlanId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

