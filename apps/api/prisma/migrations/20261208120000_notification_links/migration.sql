-- What each notification is about, so tapping it opens that screen in the app.
ALTER TABLE "notifications" ADD COLUMN "appointmentId" TEXT;
ALTER TABLE "notifications" ADD COLUMN "businessId" TEXT;
