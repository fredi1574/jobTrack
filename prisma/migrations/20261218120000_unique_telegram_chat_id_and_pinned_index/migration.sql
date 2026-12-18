-- Enforce unique User.telegramChatId and add composite index for pinned + appliedAt list queries (idempotent)

-- Normalize blank strings to NULL so they don't violate uniqueness
UPDATE "User"
SET "telegramChatId" = NULL
WHERE "telegramChatId" IS NOT NULL AND BTRIM("telegramChatId") = '';

-- If any duplicate telegramChatId values exist from prior race conditions, clear duplicates keeping one row
WITH ranked AS (
    SELECT
        "id",
        ROW_NUMBER() OVER (PARTITION BY "telegramChatId" ORDER BY "id" ASC) AS rn
    FROM "User"
    WHERE "telegramChatId" IS NOT NULL
)
UPDATE "User"
SET "telegramChatId" = NULL
WHERE "id" IN (SELECT "id" FROM ranked WHERE rn > 1);

DROP INDEX IF EXISTS "User_telegramChatId_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "User_telegramChatId_key" ON "User"("telegramChatId");

CREATE INDEX IF NOT EXISTS "Application_UserId_pinned_appliedAt_idx"
    ON "Application"("UserId", "pinned" DESC, "appliedAt" DESC);
