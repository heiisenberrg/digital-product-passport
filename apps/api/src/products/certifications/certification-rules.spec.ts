import { certificationStatus, datesError } from './certification-rules.js';
import { EXPIRY_BEFORE_ISSUE } from './certifications.schemas.js';

describe('certificationStatus', () => {
  const today = '2026-12-13';

  it('is valid through the expiry date', () => {
    expect(certificationStatus('2027-03-01', today)).toBe('valid');
    expect(certificationStatus('2026-12-13', today)).toBe('valid');
  });

  it('is expired from the day after', () => {
    expect(certificationStatus('2026-12-12', today)).toBe('expired');
    expect(certificationStatus('2025-11-17', today)).toBe('expired');
  });

  it('is valid when the certificate doesn’t expire', () => {
    expect(certificationStatus(null, today)).toBe('valid');
  });
});

describe('datesError', () => {
  it('accepts an expiry on or after the issue date, or none', () => {
    expect(datesError('2026-06-10', '2027-06-09')).toBeNull();
    expect(datesError('2026-06-10', '2026-06-11')).toBeNull();
    expect(datesError('2026-06-10', '2026-06-10')).toBeNull();
    expect(datesError('2026-06-10', null)).toBeNull();
  });

  it('refuses an expiry before the issue date', () => {
    expect(datesError('2026-06-10', '2026-06-09')).toBe(EXPIRY_BEFORE_ISSUE);
    expect(datesError('2026-06-10', '2026-06-01')).toBe(EXPIRY_BEFORE_ISSUE);
  });
});
