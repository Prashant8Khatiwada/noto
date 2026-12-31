-- AlterTable
ALTER TABLE "RoadNode" ADD COLUMN "quiz" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "quizMust" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "QuizResult" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "roadmapId" UUID,
    "nodeId" UUID,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "points" INTEGER NOT NULL DEFAULT 0,
    "passedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuizResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuizResult_userId_nodeId_key" ON "QuizResult"("userId", "nodeId");

-- CreateIndex
CREATE INDEX "QuizResult_roadmapId_idx" ON "QuizResult"("roadmapId");

-- CreateIndex
CREATE INDEX "QuizResult_nodeId_idx" ON "QuizResult"("nodeId");

-- AddForeignKey
ALTER TABLE "QuizResult" ADD CONSTRAINT "QuizResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizResult" ADD CONSTRAINT "QuizResult_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizResult" ADD CONSTRAINT "QuizResult_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "RoadNode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
