-- A weekly look back by email, on a day of the week (0 = Sunday)
ALTER TABLE "ReminderSetting" ADD COLUMN "weekEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "weekDay" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastWeekOn" DATE;
