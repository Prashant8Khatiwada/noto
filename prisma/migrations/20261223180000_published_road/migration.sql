-- A roadmap as a public article. "draft" is what its owner last looked at,
-- "live" the frozen copy everyone can read (null = not public).
CREATE TABLE "PublishedRoad" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "slug" TEXT,
    "choices" JSONB NOT NULL,
    "draft" JSONB NOT NULL,
    "live" JSONB,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PublishedRoad_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PublishedRoad_threadId_key" ON "PublishedRoad"("threadId");
CREATE UNIQUE INDEX "PublishedRoad_slug_key" ON "PublishedRoad"("slug");
CREATE INDEX "PublishedRoad_userId_idx" ON "PublishedRoad"("userId");
ALTER TABLE "PublishedRoad" ADD CONSTRAINT "PublishedRoad_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublishedRoad" ADD CONSTRAINT "PublishedRoad_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;
