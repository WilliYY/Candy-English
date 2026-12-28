-- No chat content or foreign keys. One reusable counter per scope.
CREATE TABLE "CattyQuota" (
    "key" VARCHAR(80) NOT NULL,
    "period" INTEGER NOT NULL,
    "used" INTEGER NOT NULL,
    CONSTRAINT "CattyQuota_pkey" PRIMARY KEY ("key")
);
