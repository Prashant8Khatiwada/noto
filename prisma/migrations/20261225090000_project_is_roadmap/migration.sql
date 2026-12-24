-- A project and its roadmap become one thing: one roadmap per project, none without one.
-- Nothing is removed: "Item"."stop" and "Roadmap"."title" stay, unused.
ALTER TABLE "Item" ADD COLUMN "fromRoad" BOOLEAN NOT NULL DEFAULT false;

-- ---- reading a to-do's text as a stop
CREATE FUNCTION pg_temp.head(t text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((SELECT l FROM regexp_split_to_table(t, E'\n') WITH ORDINALITY x(l, n)
    WHERE btrim(l) <> '' ORDER BY n LIMIT 1), '') $$;
CREATE FUNCTION pg_temp.rest(t text) RETURNS text LANGUAGE sql AS $$
  SELECT left(btrim(coalesce(substring(ltrim(t, E' \n') FROM E'\n(.*)$'), ''), E' \n'), 10000) $$;
CREATE FUNCTION pg_temp.url(t text) RETURNS text LANGUAGE sql AS $$
  SELECT rtrim(coalesce(substring(pg_temp.head(t) FROM 'https?://[^\s<>"'')\]]+'), ''), '.,;:!?') $$;
CREATE FUNCTION pg_temp.plain(t text) RETURNS text LANGUAGE sql AS $$
  SELECT btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    pg_temp.head(t),
    '^#+\s*', ''),
    '\[([^\]]+)\]\([^)]*\)', '\1', 'g'),
    'https?://\S+', '', 'g'),
    '(^|\s)\+[[:alnum:]_-]+', '', 'g'),
    '[*_`]', '', 'g'),
    '[\s:–—-]+$', '')) $$;
CREATE FUNCTION pg_temp.name(t text) RETURNS text LANGUAGE sql AS $$
  SELECT left(coalesce(nullif(coalesce(
    substring(pg_temp.plain(t) FROM '^[[:alpha:]]+\s+\d+(?:\s*[-–]\s*\d+)?\s*[:—–-]\s*(.+)$'),
    pg_temp.plain(t)), ''), nullif(substring(pg_temp.url(t) FROM '^https?://(?:www\.)?([^/]+)'), ''), 'Stop'), 200) $$;
CREATE FUNCTION pg_temp.label(t text) RETURNS text LANGUAGE sql AS $$
  SELECT left(coalesce(
    substring(pg_temp.plain(t) FROM '^([[:alpha:]]+\s+\d+(?:\s*[-–]\s*\d+)?)\s*[:—–-]\s*.+$'), ''), 40) $$;

-- ---- 1. more than one in a project: the one it was made of stays (or the newest)
CREATE TEMP TABLE spare AS
SELECT id FROM (
  SELECT r.id, row_number() OVER (PARTITION BY r."threadId" ORDER BY
    (SELECT count(*) FROM "Item" i JOIN "RoadNode" n ON n.id = i."nodeId" WHERE n."roadmapId" = r.id) DESC,
    r."updatedAt" DESC, r.id) AS nth
  FROM "Roadmap" r WHERE r."threadId" IS NOT NULL) x
WHERE nth > 1;
UPDATE "RoadNode" n SET "done" = (i.status = 'DONE') FROM "Item" i
WHERE i."nodeId" = n.id AND n."roadmapId" IN (SELECT id FROM spare);
UPDATE "Item" i SET "nodeId" = NULL FROM "RoadNode" n
WHERE i."nodeId" = n.id AND n."roadmapId" IN (SELECT id FROM spare);
UPDATE "Roadmap" SET "threadId" = NULL WHERE id IN (SELECT id FROM spare);

-- ---- 2. a roadmap on its own gets its project
CREATE TEMP TABLE alone AS
SELECT r.id AS road, gen_random_uuid() AS thread, r."userId", r.title, r.description, r."createdAt", r."updatedAt",
  coalesce(nullif(left(btrim(regexp_replace(regexp_replace(lower(r.title), '[^a-z0-9\s-]', '', 'g'), '[\s-]+', '-', 'g'), '-'), 50), ''), 'thread') AS slug
FROM "Roadmap" r WHERE r."threadId" IS NULL;
INSERT INTO "Thread" (id, "userId", title, slug, description, kind, "lastActivityAt", "createdAt", "updatedAt")
SELECT a.thread, a."userId", a.title,
  CASE WHEN EXISTS (SELECT 1 FROM "Thread" t WHERE t."userId" = a."userId" AND t.slug = a.slug)
    OR EXISTS (SELECT 1 FROM alone b WHERE b."userId" = a."userId" AND b.slug = a.slug AND b.road < a.road)
  THEN a.slug || '-' || left(a.road::text, 8) ELSE a.slug END,
  a.description, 'PROJECT', a."updatedAt", a."createdAt", now()
FROM alone a;
UPDATE "Roadmap" r SET "threadId" = a.thread FROM alone a WHERE a.road = r.id;

-- ---- 3. a project's to-dos in order become the stops of its roadmap, as they were shown
CREATE TEMP TABLE stops AS
SELECT i.id AS item, gen_random_uuid() AS node, i."threadId", t."userId", i.body,
  row_number() OVER (PARTITION BY i."threadId" ORDER BY
    (i.status IS DISTINCT FROM 'DONE'), CASE WHEN i.status = 'DONE' THEN i."closedAt" END, i.stop, i.id) AS nth
FROM "Item" i JOIN "Thread" t ON t.id = i."threadId" AND t."userId" = i."userId"
WHERE i.stop IS NOT NULL AND i."nodeId" IS NULL AND i."parentId" IS NULL AND i.type = 'TODO';
INSERT INTO "Roadmap" (id, "userId", "threadId", title, "updatedAt")
SELECT gen_random_uuid(), s."userId", s."threadId", '', now()
FROM (SELECT DISTINCT "userId", "threadId" FROM stops) s
WHERE NOT EXISTS (SELECT 1 FROM "Roadmap" r WHERE r."threadId" = s."threadId");
CREATE TEMP TABLE placed AS
SELECT s.*, r.id AS road,
  (SELECT coalesce(max(position), 0) FROM "RoadNode" n WHERE n."roadmapId" = r.id) + s.nth * 1000 AS position
FROM stops s JOIN "Roadmap" r ON r."threadId" = s."threadId";
INSERT INTO "RoadNode" (id, "roadmapId", position, title, label, note)
SELECT node, road, position, pg_temp.name(body), pg_temp.label(body), pg_temp.rest(body) FROM placed;
UPDATE "Item" i SET "nodeId" = p.node FROM placed p WHERE p.item = i.id;
-- its steps, and after them its link
CREATE TEMP TABLE steps AS
SELECT c.id AS item, gen_random_uuid() AS node, p.road, p.node AS parent, c.body,
  p.position + row_number() OVER (PARTITION BY p.item ORDER BY c.position, c."createdAt", c.id) AS position
FROM "Item" c JOIN placed p ON p.item = c."parentId" WHERE c.type = 'TODO' AND c."nodeId" IS NULL;
INSERT INTO "RoadNode" (id, "roadmapId", "parentId", position, title, url, note)
SELECT node, road, parent, position,
  left(coalesce(nullif(pg_temp.plain(body), ''), pg_temp.name(body)), 200), pg_temp.url(body), pg_temp.rest(body)
FROM steps;
UPDATE "Item" i SET "nodeId" = s.node FROM steps s WHERE s.item = i.id;
INSERT INTO "RoadNode" (id, "roadmapId", "parentId", position, kind, title, url)
SELECT gen_random_uuid(), road, node, position + 999, 'LINK',
  coalesce(nullif(substring(pg_temp.url(body) FROM '^https?://(?:www\.)?([^/]+)'), ''), 'Link'), pg_temp.url(body)
FROM placed WHERE pg_temp.url(body) <> '';

-- ---- 4. every line that can be done is a to-do or a question in the project
CREATE TEMP TABLE missing AS
SELECT n.id AS node, gen_random_uuid() AS item, r."userId", r."threadId", n."parentId", n.title, n.label, n.url, n.position,
  n.kind = 'QUESTION' OR (n.title LIKE '%?' AND NOT EXISTS (SELECT 1 FROM "RoadNode" c WHERE c."parentId" = n.id)) AS asks,
  n.done OR (n.kind <> 'QUESTION'
    AND EXISTS (SELECT 1 FROM "RoadNode" c WHERE c."parentId" = n.id AND c.kind <> 'LINK')
    AND NOT EXISTS (SELECT 1 FROM "RoadNode" c WHERE c."parentId" = n.id AND c.kind <> 'LINK' AND NOT c.done)) AS done
FROM "RoadNode" n JOIN "Roadmap" r ON r.id = n."roadmapId" LEFT JOIN "RoadNode" p ON p.id = n."parentId"
WHERE n.kind <> 'LINK' AND NOT EXISTS (SELECT 1 FROM "Item" i WHERE i."nodeId" = n.id)
  AND (n."parentId" IS NULL OR p."parentId" IS NULL OR n.kind = 'QUESTION');
INSERT INTO "Item" (id, "userId", "threadId", "nodeId", "fromRoad", type, status, "closedAt", body, position, "createdAt", "updatedAt")
SELECT m.item, m."userId", m."threadId", m.node, true,
  CASE WHEN m.asks THEN 'LOOP' ELSE 'TODO' END::"ItemType",
  CASE WHEN m.done THEN 'DONE' ELSE 'OPEN' END::"ItemStatus",
  CASE WHEN m.done THEN now() END,
  CASE WHEN m.label = '' THEN '' ELSE m.label || ': ' END || m.title || CASE WHEN m.url = '' THEN '' ELSE ' ' || m.url END,
  m.position, now() + m.position * interval '1 millisecond', now()
FROM missing m;
UPDATE "Item" i SET "parentId" = p.id
FROM missing m JOIN "Item" p ON p."nodeId" = m."parentId" AND p.type = 'TODO' AND p."parentId" IS NULL
WHERE i.id = m.item AND NOT m.asks;

-- ---- 5. and from now on it can't be otherwise
ALTER TABLE "Roadmap" DROP CONSTRAINT "Roadmap_threadId_fkey";
ALTER TABLE "Roadmap" ALTER COLUMN "threadId" SET NOT NULL, ALTER COLUMN title SET DEFAULT '';
DROP INDEX "Roadmap_threadId_idx";
CREATE UNIQUE INDEX "Roadmap_threadId_key" ON "Roadmap"("threadId");
ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_threadId_fkey"
  FOREIGN KEY ("threadId") REFERENCES "Thread"(id) ON DELETE CASCADE ON UPDATE CASCADE;
DROP TABLE spare, alone, stops, placed, steps, missing;
