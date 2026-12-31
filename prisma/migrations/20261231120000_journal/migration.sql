-- CreateTable
CREATE TABLE "JournalPage" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "roadmapId" UUID,
    "nodeId" UUID,
    "road" TEXT NOT NULL,
    "stop" TEXT NOT NULL,
    "place" INTEGER NOT NULL,
    "places" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "photoId" UUID,
    "points" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalPage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JournalPage_userId_createdAt_idx" ON "JournalPage"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "JournalPage_roadmapId_idx" ON "JournalPage"("roadmapId");

-- CreateIndex
CREATE INDEX "JournalPage_nodeId_idx" ON "JournalPage"("nodeId");

-- CreateIndex
CREATE UNIQUE INDEX "JournalPage_userId_nodeId_key" ON "JournalPage"("userId", "nodeId");

-- AddForeignKey
ALTER TABLE "JournalPage" ADD CONSTRAINT "JournalPage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPage" ADD CONSTRAINT "JournalPage_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPage" ADD CONSTRAINT "JournalPage_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "RoadNode"("id") ON DELETE SET NULL ON UPDATE CASCADE;

