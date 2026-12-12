-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "geminiApiKeyEncrypted" TEXT,
ADD COLUMN IF NOT EXISTS "masterResume" JSONB;
