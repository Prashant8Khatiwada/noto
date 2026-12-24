-- A roadmap added from a published one remembers where it came from.
ALTER TABLE "Roadmap" ADD COLUMN "fromSlug" TEXT,
ADD COLUMN "fromAuthor" TEXT;
