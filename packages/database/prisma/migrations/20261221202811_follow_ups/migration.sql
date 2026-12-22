-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('PENDING', 'CONTACTED', 'BOOKED', 'COMPLETED', 'UNREACHABLE', 'POSTPONED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FollowUpKind" AS ENUM ('APPOINTMENT', 'REMINDER');

-- CreateTable
CREATE TABLE "FollowUpTask" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "dentistId" UUID,
    "serviceId" UUID,
    "kind" "FollowUpKind" NOT NULL DEFAULT 'APPOINTMENT',
    "reason" TEXT NOT NULL,
    "dueFrom" DATE NOT NULL,
    "dueTo" DATE,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'PENDING',
    "assignedToId" UUID,
    "appointmentId" UUID,
    "contactAttempts" INTEGER NOT NULL DEFAULT 0,
    "lastContactedAt" TIMESTAMP(3),
    "lastNote" TEXT,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FollowUpTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FollowUpTask_appointmentId_key" ON "FollowUpTask"("appointmentId");

-- CreateIndex
CREATE INDEX "FollowUpTask_organizationId_status_dueFrom_idx" ON "FollowUpTask"("organizationId", "status", "dueFrom");

-- CreateIndex
CREATE INDEX "FollowUpTask_patientId_idx" ON "FollowUpTask"("patientId");

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_dentistId_fkey" FOREIGN KEY ("dentistId") REFERENCES "Dentist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A range must not end before it starts.
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_due_range" CHECK ("dueTo" IS NULL OR "dueTo" >= "dueFrom");
-- Only a booked task points to an appointment (the appointment may later be deleted: SET NULL).
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_booked_link" CHECK ("appointmentId" IS NULL OR "status" IN ('BOOKED', 'COMPLETED'));
