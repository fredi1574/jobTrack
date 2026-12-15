-- AlterTable: User (add Telegram deep-link token, DB-backed manual search cooldown, remove unused ntfyTopicUrl)
ALTER TABLE "User"
  DROP COLUMN IF EXISTS "ntfyTopicUrl",
  ADD COLUMN IF NOT EXISTS "telegramLinkToken" TEXT,
  ADD COLUMN IF NOT EXISTS "telegramLinkTokenExpiresAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lastManualSearchAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "User_telegramLinkToken_key" ON "User"("telegramLinkToken");
CREATE INDEX IF NOT EXISTS "User_telegramChatId_idx" ON "User"("telegramChatId");

-- CreateIndex: Application composite indexes for status filtering & agent URL deduplication
CREATE INDEX IF NOT EXISTS "Application_UserId_status_idx" ON "Application"("UserId", "status");
CREATE INDEX IF NOT EXISTS "Application_UserId_url_idx" ON "Application"("UserId", "url");

-- CreateTable: ApplicationStatusHistory
CREATE TABLE IF NOT EXISTS "ApplicationStatusHistory" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "fromStatus" TEXT,
  "toStatus" TEXT NOT NULL,
  "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ApplicationStatusHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ApplicationStatusHistory_applicationId_changedAt_idx"
  ON "ApplicationStatusHistory"("applicationId", "changedAt" DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ApplicationStatusHistory_applicationId_fkey'
  ) THEN
    ALTER TABLE "ApplicationStatusHistory"
      ADD CONSTRAINT "ApplicationStatusHistory_applicationId_fkey"
      FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- CreateTable: AgentRun
CREATE TABLE IF NOT EXISTS "AgentRun" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "trigger" TEXT NOT NULL DEFAULT 'scheduled',
  "status" TEXT NOT NULL,
  "totalRaw" INTEGER NOT NULL DEFAULT 0,
  "freshCount" INTEGER NOT NULL DEFAULT 0,
  "matchedCount" INTEGER NOT NULL DEFAULT 0,
  "createdCount" INTEGER NOT NULL DEFAULT 0,
  "minFitScore" INTEGER NOT NULL DEFAULT 70,
  "errorMessage" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),

  CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AgentRun_userId_startedAt_idx"
  ON "AgentRun"("userId", "startedAt" DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'AgentRun_userId_fkey'
  ) THEN
    ALTER TABLE "AgentRun"
      ADD CONSTRAINT "AgentRun_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
