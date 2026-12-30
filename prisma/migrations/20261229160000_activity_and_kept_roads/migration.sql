-- A roadmap can outlive its project: the project's row stays to hold it, out of every list
-- of projects.
ALTER TABLE "Thread" ADD COLUMN "roadOnly" BOOLEAN NOT NULL DEFAULT false;

-- What someone did, in their own words. No keys to the things themselves, so an entry
-- stays when they're deleted.
CREATE TABLE "Activity" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "what" TEXT NOT NULL,
    "did" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "threadId" UUID,
    "place" TEXT NOT NULL DEFAULT '',
    "refId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Activity_userId_createdAt_id_idx" ON "Activity"("userId", "createdAt", "id");
CREATE INDEX "Activity_userId_threadId_createdAt_idx" ON "Activity"("userId", "threadId", "createdAt");
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- What can still be told of the time before: projects, lines and decisions that are there
INSERT INTO "Activity" ("id", "userId", "what", "did", "title", "threadId", "place", "refId", "createdAt")
SELECT gen_random_uuid(), "userId", 'project', 'created', left("title", 140), "id", left("title", 140), "id", "createdAt"
FROM "Thread";

INSERT INTO "Activity" ("id", "userId", "what", "did", "title", "threadId", "place", "refId", "createdAt")
SELECT gen_random_uuid(), i."userId",
    CASE i."type" WHEN 'NOTE' THEN 'note' WHEN 'TODO' THEN 'todo' ELSE 'question' END, 'created',
    coalesce(nullif(left(btrim(regexp_replace(regexp_replace(split_part(btrim(i."body", E' \r\n\t'), E'\n', 1), '!\[[^]]*\]\([^)]*\)', '', 'g'), '^#+\s+', '')), 140), ''), 'A picture'),
    i."threadId", coalesce(left(t."title", 140), ''), i."id", i."createdAt"
FROM "Item" i LEFT JOIN "Thread" t ON t."id" = i."threadId"
WHERE i."parentId" IS NULL AND NOT i."fromRoad";

INSERT INTO "Activity" ("id", "userId", "what", "did", "title", "threadId", "place", "refId", "createdAt")
SELECT gen_random_uuid(), i."userId",
    CASE i."type" WHEN 'LOOP' THEN 'question' ELSE 'todo' END,
    CASE i."status" WHEN 'DONE' THEN 'done' ELSE 'dropped' END,
    coalesce(nullif(left(btrim(regexp_replace(regexp_replace(split_part(btrim(i."body", E' \r\n\t'), E'\n', 1), '!\[[^]]*\]\([^)]*\)', '', 'g'), '^#+\s+', '')), 140), ''), 'A picture'),
    i."threadId", coalesce(left(t."title", 140), ''), i."id", i."closedAt"
FROM "Item" i LEFT JOIN "Thread" t ON t."id" = i."threadId"
WHERE i."type" <> 'NOTE' AND i."status" IN ('DONE', 'DROPPED') AND i."closedAt" IS NOT NULL;

INSERT INTO "Activity" ("id", "userId", "what", "did", "title", "threadId", "place", "refId", "createdAt")
SELECT gen_random_uuid(), d."userId", 'decision', 'created', left(d."title", 140),
    d."threadId", coalesce(left(t."title", 140), ''), d."id", d."createdAt"
FROM "Decision" d LEFT JOIN "Thread" t ON t."id" = d."threadId";
