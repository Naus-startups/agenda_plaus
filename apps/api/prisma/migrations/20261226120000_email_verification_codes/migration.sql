-- Email verification by 6-digit code. Only adds columns: rows and links already sent stay valid.
-- "attempts": wrong codes typed against this one. "revokedAt": replaced by a newer code; the
-- row is kept for a day so the number of emails sent per account can be limited.
ALTER TABLE "email_verification_tokens" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "email_verification_tokens" ADD COLUMN "revokedAt" TIMESTAMP(3);
