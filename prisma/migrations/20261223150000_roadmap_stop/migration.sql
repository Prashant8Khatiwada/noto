-- A to-do's place on its project's roadmap; null = not on it.
ALTER TABLE "Item" ADD COLUMN "stop" INTEGER;

-- Until now every to-do in a project was on its road. Keep the ones that read
-- as a plan (5 or more); the rest have no roadmap until someone makes one.
UPDATE "Item" i SET "stop" = o.n
FROM (
  SELECT id,
    row_number() OVER (PARTITION BY "threadId" ORDER BY day NULLS LAST, "createdAt") - 1 AS n,
    count(*) OVER (PARTITION BY "threadId") AS total
  FROM "Item"
  WHERE type = 'TODO' AND status IN ('OPEN', 'DONE') AND "parentId" IS NULL AND "threadId" IS NOT NULL
) o
WHERE o.id = i.id AND o.total >= 5;
