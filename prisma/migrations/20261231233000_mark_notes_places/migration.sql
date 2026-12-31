-- AlterTable
ALTER TABLE "ReadMark" ADD COLUMN "note" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "ReadPlace" (
    "userId" UUID NOT NULL,
    "doc" TEXT NOT NULL,
    "start" INTEGER NOT NULL,
    "quote" TEXT NOT NULL,
    "into" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReadPlace_pkey" PRIMARY KEY ("userId","doc")
);

-- AddForeignKey
ALTER TABLE "ReadPlace" ADD CONSTRAINT "ReadPlace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
