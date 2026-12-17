-- AlterTable
-- Goes up with every new password. Access tokens carry the version they were
-- issued under, so a new password ends every sign-in at once (schema.prisma).
ALTER TABLE "users" ADD COLUMN "password_version" INTEGER NOT NULL DEFAULT 0;
