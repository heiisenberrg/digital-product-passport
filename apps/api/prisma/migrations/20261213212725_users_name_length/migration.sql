-- Hand-written: a CHECK constraint, which schema.prisma can't express. The
-- limit matches the API (users.schemas.ts). Blank names are already refused
-- (users_name_not_blank).
ALTER TABLE "users"
  ADD CONSTRAINT "users_name_length" CHECK (char_length("name") <= 100);
