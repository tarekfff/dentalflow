-- AlterTable
ALTER TABLE "Invitation" ADD COLUMN     "dentistId" UUID;

-- CreateIndex
CREATE INDEX "Invitation_dentistId_idx" ON "Invitation"("dentistId");

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_dentistId_fkey" FOREIGN KEY ("dentistId") REFERENCES "Dentist"("id") ON DELETE SET NULL ON UPDATE CASCADE;
