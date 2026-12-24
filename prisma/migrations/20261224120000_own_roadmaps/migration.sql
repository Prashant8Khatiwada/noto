-- Roadmaps that stand on their own: a list with levels (stages, topics, steps).
-- "Item"."nodeId" links a to-do to the line it came from.
CREATE TABLE "Roadmap" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "threadId" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Roadmap_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RoadNode" (
    "id" UUID NOT NULL,
    "roadmapId" UUID NOT NULL,
    "parentId" UUID,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "done" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "RoadNode_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Item" ADD COLUMN "nodeId" UUID;
CREATE INDEX "Roadmap_userId_updatedAt_idx" ON "Roadmap"("userId", "updatedAt");
CREATE INDEX "Roadmap_threadId_idx" ON "Roadmap"("threadId");
CREATE INDEX "RoadNode_roadmapId_position_idx" ON "RoadNode"("roadmapId", "position");
CREATE INDEX "RoadNode_parentId_idx" ON "RoadNode"("parentId");
CREATE UNIQUE INDEX "Item_nodeId_key" ON "Item"("nodeId");
ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RoadNode" ADD CONSTRAINT "RoadNode_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoadNode" ADD CONSTRAINT "RoadNode_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "RoadNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Item" ADD CONSTRAINT "Item_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "RoadNode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
