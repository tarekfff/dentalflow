-- Alone in its migration: PostgreSQL cannot use a new enum value in the transaction that adds it.
ALTER TYPE "PlanFeature" ADD VALUE 'CRM';
ALTER TYPE "PlanFeature" ADD VALUE 'STOCK';
