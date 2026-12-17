BEGIN;

ALTER TABLE "users" ADD COLUMN "must_change_password" BOOLEAN NOT NULL DEFAULT false;

-- Include accounts already created through Users, even if they tried signing in.
-- Seeded accounts have no administrator creation request. Preserve chosen passwords.
WITH pending AS (
  UPDATE users u
     SET must_change_password = true, password_version = password_version + 1
   WHERE u.password_version = 0
     AND EXISTS (
       SELECT 1 FROM audit_logs a
        WHERE a.organization_id = u.organization_id AND a.entity_id = u.id
          AND a.action = 'USER_CREATED' AND a.actor_id <> u.id AND a.request_id IS NOT NULL
     )
     AND NOT EXISTS (
       SELECT 1 FROM audit_logs a WHERE a.entity_id = u.id AND a.action = 'PASSWORD_CHANGED'
     )
   RETURNING u.id
)
UPDATE refresh_token_families
   SET revoked_at = now()
 WHERE user_id IN (SELECT id FROM pending) AND revoked_at IS NULL;

COMMIT;
