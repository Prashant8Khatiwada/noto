-- A line of a roadmap can be more than a step: a link, a question, a choice.
-- A stop can have its own words above it and its own icon.
CREATE TYPE "RoadNodeKind" AS ENUM ('STEP', 'LINK', 'QUESTION', 'CHOICE');
ALTER TABLE "RoadNode" ADD COLUMN "kind" "RoadNodeKind" NOT NULL DEFAULT 'STEP',
ADD COLUMN "url" TEXT NOT NULL DEFAULT '',
ADD COLUMN "label" TEXT NOT NULL DEFAULT '',
ADD COLUMN "icon" TEXT NOT NULL DEFAULT '';
