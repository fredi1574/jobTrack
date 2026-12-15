-- AlterTable: User (configurable salary currency, default ILS)
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'ILS';

-- AlterTable: Contact (optional link to Application, preserved on application delete)
ALTER TABLE "Contact"
  ADD COLUMN IF NOT EXISTS "applicationId" TEXT;

CREATE INDEX IF NOT EXISTS "Contact_applicationId_idx" ON "Contact"("applicationId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Contact_applicationId_fkey'
  ) THEN
    ALTER TABLE "Contact"
      ADD CONSTRAINT "Contact_applicationId_fkey"
      FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
