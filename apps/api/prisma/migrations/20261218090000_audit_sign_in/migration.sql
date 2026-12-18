-- AlterEnum
-- A successful sign-in is recorded in the audit log, written with the
-- sign-in time (users.last_login_at). Failed attempts aren't: the sign-in
-- limits deal with those. The value goes last, as in schema.prisma.
ALTER TYPE "audit_action" ADD VALUE 'SIGNED_IN';
