-- CreateTable
CREATE TABLE "StreakDay" (
    "userId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "moved" BOOLEAN NOT NULL DEFAULT false,
    "restored" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StreakDay_pkey" PRIMARY KEY ("userId","day")
);

-- AddForeignKey
ALTER TABLE "StreakDay" ADD CONSTRAINT "StreakDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- What was done before there were streaks counts too
INSERT INTO "StreakDay" ("userId", "day", "moved")
SELECT DISTINCT a."userId", ((a."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE coalesce(z.name, 'UTC'))::date, true
FROM "Activity" a
LEFT JOIN "ReminderSetting" r ON r."userId" = a."userId"
LEFT JOIN pg_timezone_names z ON z.name = r."timeZone"
WHERE (a."what" = 'roadmap' AND a."did" = 'ticked') OR (a."what" = 'journal' AND a."did" = 'created');
