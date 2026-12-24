-- Noto's own account: its roads carry a mark. Only set by scripts/official, never in the app.
ALTER TABLE "User" ADD COLUMN "official" BOOLEAN NOT NULL DEFAULT false;
