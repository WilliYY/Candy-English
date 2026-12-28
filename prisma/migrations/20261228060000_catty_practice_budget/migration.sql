CREATE TABLE "CattyPractice" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "topic" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL,
    "correct" INTEGER NOT NULL,
    "streak" INTEGER NOT NULL,
    "nextReviewAt" TIMESTAMP(3) NOT NULL,
    "lastPracticedAt" TIMESTAMP(3) NOT NULL,
    PRIMARY KEY ("userId", "topic"),
    CHECK ("attempts" >= "correct" AND "correct" >= "streak" AND "streak" >= 0)
);

CREATE TABLE "CattyBudget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "limitCents" INTEGER,
    "usdCents" INTEGER NOT NULL DEFAULT 600,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,
    CHECK ("limitCents" >= 0 AND "usdCents" > 0)
);
INSERT INTO "CattyBudget" ("id","updatedAt") VALUES ('school', CURRENT_TIMESTAMP);

CREATE TABLE "CattySpend" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "day" INTEGER NOT NULL,
    "channel" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "micros" BIGINT NOT NULL CHECK ("micros" >= 0),
    "usdCents" INTEGER NOT NULL,
    "input" INTEGER,
    "output" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CattySpend_day_state_idx" ON "CattySpend"("day", "state");
