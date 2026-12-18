import {
  type CertificationStatus,
  EXPIRY_BEFORE_ISSUE,
} from './certifications.schemas.js';

/**
 * Valid through its expiry date, expired from the day after. One that doesn't
 * expire is always valid. Days are "YYYY-MM-DD", so they compare as text.
 */
export function certificationStatus(
  expiryDate: string | null,
  today: string,
): CertificationStatus {
  return expiryDate !== null && expiryDate < today ? 'expired' : 'valid';
}

/**
 * Why the dates can't be saved, or null when they can: an expiry date must
 * be on or after the issue date (the database checks it too).
 */
export function datesError(
  issueDate: string,
  expiryDate: string | null,
): string | null {
  return expiryDate !== null && expiryDate < issueDate
    ? EXPIRY_BEFORE_ISSUE
    : null;
}
