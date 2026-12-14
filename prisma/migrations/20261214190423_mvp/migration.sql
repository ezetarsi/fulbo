-- CreateTable
CREATE TABLE "MvpVote" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MvpVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MvpVote_targetId_idx" ON "MvpVote"("targetId");

-- CreateIndex
CREATE UNIQUE INDEX "MvpVote_matchId_voterId_key" ON "MvpVote"("matchId", "voterId");

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MvpVote" ADD CONSTRAINT "MvpVote_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
