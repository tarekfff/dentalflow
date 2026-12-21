-- CreateEnum
CREATE TYPE "AppointmentSource" AS ENUM ('STAFF', 'ONLINE');

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "manageTokenHash" TEXT,
ADD COLUMN     "source" "AppointmentSource" NOT NULL DEFAULT 'STAFF';

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_manageTokenHash_key" ON "Appointment"("manageTokenHash");

