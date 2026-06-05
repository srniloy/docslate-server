-- Create migration for missing User.lastActiveAt
ALTER TABLE "User" ADD COLUMN "lastActiveAt" TIMESTAMP(3);
