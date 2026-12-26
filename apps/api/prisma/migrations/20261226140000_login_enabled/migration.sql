-- Employees who aren't cashiers only confirm their email and never sign in. Every account that
-- already exists keeps its access.
-- AlterTable
ALTER TABLE "users" ADD COLUMN "loginEnabled" BOOLEAN NOT NULL DEFAULT true;
