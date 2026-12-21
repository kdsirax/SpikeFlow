-- AlterEnum
ALTER TYPE "Runtime" ADD VALUE 'KUBERNETES';

-- AlterTable
ALTER TABLE "GraphQLService" ADD COLUMN "kubernetesEndpoint" TEXT;
