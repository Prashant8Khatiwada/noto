-- CreateTable
CREATE TABLE "ReadFinish" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "doc" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadFinish_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReadFinish_userId_doc_idx" ON "ReadFinish"("userId", "doc");

-- AddForeignKey
ALTER TABLE "ReadFinish" ADD CONSTRAINT "ReadFinish_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
