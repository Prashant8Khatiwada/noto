-- CreateEnum
CREATE TYPE "ThreadEventType" AS ENUM ('NEXT_STEP');

-- CreateTable
CREATE TABLE "ThreadEvent" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "type" "ThreadEventType" NOT NULL,
    "text" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ThreadEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ThreadEvent_threadId_createdAt_idx" ON "ThreadEvent"("threadId", "createdAt");

-- AddForeignKey
ALTER TABLE "ThreadEvent" ADD CONSTRAINT "ThreadEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThreadEvent" ADD CONSTRAINT "ThreadEvent_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Start each project's history with the next step it has now.
INSERT INTO "ThreadEvent" ("id", "userId", "threadId", "type", "text", "createdAt")
SELECT gen_random_uuid(), "userId", "id", 'NEXT_STEP', "nextStep", "updatedAt"
FROM "Thread"
WHERE "nextStep" IS NOT NULL;
