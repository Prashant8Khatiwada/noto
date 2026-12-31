-- CreateTable
CREATE TABLE "ReadBegun" (
    "userId" UUID NOT NULL,
    "doc" TEXT NOT NULL,
    "wpm" INTEGER NOT NULL,
    "words" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "seconds" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "ReadBegun_pkey" PRIMARY KEY ("userId", "doc")
);

-- AddForeignKey
ALTER TABLE "ReadBegun" ADD CONSTRAINT "ReadBegun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- What was begun before this takes as long as it was said to at first, at the usual pace
INSERT INTO "ReadBegun" ("userId", "doc", "wpm") SELECT DISTINCT "userId", "doc", 220 FROM "ReadTime";
