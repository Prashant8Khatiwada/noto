-- CreateTable
CREATE TABLE "ReadPace" (
    "userId" UUID NOT NULL,
    "words" DOUBLE PRECISION NOT NULL,
    "seconds" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "ReadPace_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "ReadPace" ADD CONSTRAINT "ReadPace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
