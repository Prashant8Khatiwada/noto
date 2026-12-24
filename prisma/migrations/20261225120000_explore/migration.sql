-- Published roadmaps can be found in Explore if their author says so; what's public
-- already stays findable by its link only.
ALTER TABLE "PublishedRoad" ADD COLUMN "listed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "hiddenAt" TIMESTAMP(3);

CREATE TABLE "RoadReport" (
    "id" UUID NOT NULL,
    "roadId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoadReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RoadReport_roadId_userId_key" ON "RoadReport"("roadId", "userId");
CREATE INDEX "RoadReport_userId_idx" ON "RoadReport"("userId");
CREATE INDEX "PublishedRoad_listed_publishedAt_idx" ON "PublishedRoad"("listed", "publishedAt");
CREATE INDEX "Roadmap_fromSlug_idx" ON "Roadmap"("fromSlug");

ALTER TABLE "RoadReport" ADD CONSTRAINT "RoadReport_roadId_fkey" FOREIGN KEY ("roadId") REFERENCES "PublishedRoad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoadReport" ADD CONSTRAINT "RoadReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
