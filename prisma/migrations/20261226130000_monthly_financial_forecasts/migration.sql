CREATE TABLE "FinancialForecast" (
    "studentId" TEXT NOT NULL REFERENCES "FinancialStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "year" INTEGER NOT NULL CHECK ("year" BETWEEN 2026 AND 2100),
    "month" INTEGER NOT NULL CHECK ("month" BETWEEN 1 AND 12),
    "amountCents" INTEGER NOT NULL CHECK ("amountCents" BETWEEN 1 AND 99999999),
    "paymentDay" INTEGER NOT NULL CHECK ("paymentDay" BETWEEN 1 AND 31),
    "paymentMethod" TEXT NOT NULL CHECK ("paymentMethod" IN ('PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'CASH', 'OTHER')),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FinancialForecast_pkey" PRIMARY KEY ("studentId", "year", "month")
);
