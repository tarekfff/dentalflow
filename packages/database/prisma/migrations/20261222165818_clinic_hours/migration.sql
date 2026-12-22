-- AlterTable
ALTER TABLE "Dentist" ADD COLUMN     "customHours" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ClinicHours" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,

    CONSTRAINT "ClinicHours_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClinicHours_organizationId_weekday_idx" ON "ClinicHours"("organizationId", "weekday");

-- AddForeignKey
ALTER TABLE "ClinicHours" ADD CONSTRAINT "ClinicHours_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hours that a clinic already gave a dentist stay that dentist's own.
UPDATE "Dentist" SET "customHours" = true
WHERE EXISTS (SELECT 1 FROM "Availability" WHERE "Availability"."dentistId" = "Dentist"."id");
