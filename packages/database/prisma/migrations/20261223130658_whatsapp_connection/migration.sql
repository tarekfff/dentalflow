-- CreateEnum
CREATE TYPE "WhatsappState" AS ENUM ('LINKING', 'CONNECTED', 'RECONNECTING', 'LOST');

-- AlterEnum
ALTER TYPE "NotificationChannel" ADD VALUE 'WHATSAPP';

-- AlterEnum
ALTER TYPE "NotificationStatus" ADD VALUE 'QUEUED';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "sentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "WhatsappConnection" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "sessionId" TEXT NOT NULL,
    "state" "WhatsappState" NOT NULL DEFAULT 'LINKING',
    "phone" TEXT,
    "displayName" TEXT,
    "linkedAt" TIMESTAMP(3),
    "linkingSince" TIMESTAMP(3),
    "lostAt" TIMESTAMP(3),
    "alertedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappConnection_organizationId_key" ON "WhatsappConnection"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappConnection_sessionId_key" ON "WhatsappConnection"("sessionId");

-- CreateIndex
CREATE INDEX "WhatsappConnection_state_idx" ON "WhatsappConnection"("state");

-- CreateIndex
CREATE INDEX "Notification_organizationId_status_idx" ON "Notification"("organizationId", "status");

-- AddForeignKey
ALTER TABLE "WhatsappConnection" ADD CONSTRAINT "WhatsappConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
