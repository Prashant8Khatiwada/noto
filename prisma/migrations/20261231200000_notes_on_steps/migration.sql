-- CreateTable
CREATE TABLE "StepNote" (
    "nodeId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StepNote_pkey" PRIMARY KEY ("nodeId","itemId")
);

-- CreateIndex
CREATE INDEX "StepNote_itemId_idx" ON "StepNote"("itemId");

-- AddForeignKey
ALTER TABLE "StepNote" ADD CONSTRAINT "StepNote_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "RoadNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StepNote" ADD CONSTRAINT "StepNote_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
