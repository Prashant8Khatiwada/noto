-- CreateEnum
CREATE TYPE "MarkKind" AS ENUM ('HIGHLIGHT', 'BOOKMARK');

-- CreateTable
CREATE TABLE "ReadMark" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "doc" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "MarkKind" NOT NULL,
    "start" INTEGER NOT NULL,
    "quote" TEXT NOT NULL,
    "before" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadMark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadTime" (
    "userId" UUID NOT NULL,
    "doc" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,

    CONSTRAINT "ReadTime_pkey" PRIMARY KEY ("userId","doc","day")
);

-- CreateIndex
CREATE INDEX "ReadMark_userId_doc_idx" ON "ReadMark"("userId", "doc");

-- AddForeignKey
ALTER TABLE "ReadMark" ADD CONSTRAINT "ReadMark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadTime" ADD CONSTRAINT "ReadTime_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
