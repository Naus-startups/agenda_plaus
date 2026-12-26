-- What each cashier did (for the owner), and who received each payment. Nothing from before
-- this can be attributed to anyone: older payments keep a null "receivedById".
-- AlterTable
ALTER TABLE "payments" ADD COLUMN "receivedById" TEXT;

-- CreateIndex
CREATE INDEX "payments_businessId_receivedById_paidAt_idx" ON "payments"("businessId", "receivedById", "paidAt");

-- CreateTable
CREATE TABLE "staff_activities" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "appointmentId" TEXT,
    "amount" DECIMAL(10,2),
    "method" "PaymentMethod",
    "details" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_activities_businessId_createdAt_idx" ON "staff_activities"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "staff_activities_userId_type_createdAt_idx" ON "staff_activities"("userId", "type", "createdAt");

-- AddForeignKey
ALTER TABLE "staff_activities" ADD CONSTRAINT "staff_activities_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_activities" ADD CONSTRAINT "staff_activities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_activities" ADD CONSTRAINT "staff_activities_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
