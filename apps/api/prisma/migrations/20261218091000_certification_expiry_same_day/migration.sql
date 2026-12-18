-- Hand-written: a certificate may expire on the day it was issued. The check
-- from the certifications migration wanted the expiry strictly after the
-- issue date; it now allows the same day, as the API does
-- (certification-rules.ts).
ALTER TABLE "certifications"
  DROP CONSTRAINT "certifications_expiry_after_issue",
  ADD CONSTRAINT "certifications_expiry_on_or_after_issue" CHECK ("expiry_date" >= "issue_date");
