-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('NOTE', 'TODO', 'LOOP');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('OPEN', 'DONE', 'DROPPED');

-- CreateTable
CREATE TABLE "Item" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "threadId" UUID,
    "parentId" UUID,
    "position" INTEGER NOT NULL DEFAULT 0,
    "type" "ItemType" NOT NULL,
    "status" "ItemStatus",
    "body" TEXT NOT NULL,
    "day" DATE,
    "resolution" TEXT,
    "closedAt" TIMESTAMP(3),
    "closedByDecisionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Item_userId_status_day_idx" ON "Item"("userId", "status", "day");

-- CreateIndex
CREATE INDEX "Item_userId_type_createdAt_idx" ON "Item"("userId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "Item_threadId_createdAt_idx" ON "Item"("threadId", "createdAt");

-- CreateIndex
CREATE INDEX "Item_parentId_position_idx" ON "Item"("parentId", "position");

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_closedByDecisionId_fkey" FOREIGN KEY ("closedByDecisionId") REFERENCES "Decision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Copy existing data into Item, keeping ids. Entry and OpenLoop are left untouched.

-- Notes: every Entry becomes a NOTE on the day it was written.
-- Entry kinds (DISCOVERY, DECISION, LINK) collapse to NOTE; a title, if any, is kept as the first line.
INSERT INTO "Item" ("id", "userId", "threadId", "type", "status", "body", "day", "createdAt", "updatedAt")
SELECT
    "id", "userId", "threadId", 'NOTE', NULL,
    CASE WHEN "title" IS NOT NULL AND btrim("title") <> '' THEN "title" || E'\n\n' || "body" ELSE "body" END,
    "createdAt"::date, "createdAt", "updatedAt"
FROM "Entry";

-- Open loops: QUESTION becomes LOOP; TODO and FOLLOW_UP become TODO.
-- The day is the due date, or the day it was created; open ones roll over from there.
INSERT INTO "Item" ("id", "userId", "threadId", "type", "status", "body", "day", "resolution", "closedAt", "createdAt", "updatedAt")
SELECT
    "id", "userId", "threadId",
    (CASE "kind" WHEN 'QUESTION' THEN 'LOOP' ELSE 'TODO' END)::"ItemType",
    (CASE "status" WHEN 'OPEN' THEN 'OPEN' WHEN 'RESOLVED' THEN 'DONE' ELSE 'DROPPED' END)::"ItemStatus",
    "title",
    COALESCE("dueAt", "createdAt")::date,
    "resolution", "resolvedAt", "createdAt", "updatedAt"
FROM "OpenLoop";
