-- Several people on one road, each with their own ticks.
ALTER TABLE "Roadmap" ADD COLUMN "walkToken" TEXT;
CREATE UNIQUE INDEX "Roadmap_walkToken_key" ON "Roadmap"("walkToken");

CREATE TABLE "Walker" (
    "id" UUID NOT NULL,
    "roadmapId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Walker_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "WalkTick" (
    "walkerId" UUID NOT NULL,
    "nodeId" UUID NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalkTick_pkey" PRIMARY KEY ("walkerId","nodeId")
);
CREATE TABLE "WalkWave" (
    "fromId" UUID NOT NULL,
    "toId" UUID NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalkWave_pkey" PRIMARY KEY ("fromId","toId")
);

CREATE UNIQUE INDEX "Walker_roadmapId_userId_key" ON "Walker"("roadmapId", "userId");
CREATE INDEX "Walker_userId_idx" ON "Walker"("userId");
CREATE INDEX "WalkTick_nodeId_idx" ON "WalkTick"("nodeId");
CREATE INDEX "WalkWave_toId_idx" ON "WalkWave"("toId");

ALTER TABLE "Walker" ADD CONSTRAINT "Walker_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Walker" ADD CONSTRAINT "Walker_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalkTick" ADD CONSTRAINT "WalkTick_walkerId_fkey" FOREIGN KEY ("walkerId") REFERENCES "Walker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalkTick" ADD CONSTRAINT "WalkTick_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "RoadNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalkWave" ADD CONSTRAINT "WalkWave_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "Walker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalkWave" ADD CONSTRAINT "WalkWave_toId_fkey" FOREIGN KEY ("toId") REFERENCES "Walker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
