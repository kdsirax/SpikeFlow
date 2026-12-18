-- CreateIndex
CREATE INDEX "ExecutionHistory_createdAt_idx" ON "ExecutionHistory"("createdAt");

-- CreateIndex
CREATE INDEX "ExecutionHistory_operationId_createdAt_idx" ON "ExecutionHistory"("operationId", "createdAt");
