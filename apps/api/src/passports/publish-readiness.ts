import {
  BusinessRuleError,
  type FieldIssue,
} from '../common/errors/domain-errors.js';
import { certificationStatus } from '../products/certifications/certification-rules.js';
import {
  formatPercent,
  totalHundredths,
} from '../products/materials/material-rules.js';
import {
  type PassportSnapshot,
  sustainabilityFilled,
} from './passport-snapshot.js';
import type { PublishReadiness } from './passports.schemas.js';

/**
 * What publishing needs, checked on exactly what would be published, so the
 * editor's checklist and the publish endpoint can't disagree: a description,
 * production date and country of origin; a cover image; all five
 * sustainability figures; and, when there are materials, a 100% total.
 * Certifications, documents and gallery images are optional.
 * `today` is "YYYY-MM-DD" where the organization is, for expired certifications.
 */
export function publishReadiness(
  snapshot: PassportSnapshot,
  today: string,
): PublishReadiness {
  const { product } = snapshot;
  const detailsMissing: PublishReadiness['details']['missing'] = [];
  if (!product.description) detailsMissing.push('description');
  if (!product.productionDate) detailsMissing.push('productionDate');
  if (!product.originCountry) detailsMissing.push('originCountry');

  const filled = sustainabilityFilled(snapshot.sustainability);
  const hundredths = totalHundredths(
    snapshot.materials.map((material) => material.percentage),
  );
  const materialsOk = snapshot.materials.length === 0 || hundredths === 10_000;

  const checks = {
    details: { ok: detailsMissing.length === 0, missing: detailsMissing },
    coverImage: { ok: snapshot.coverImage !== null },
    sustainability: { ok: filled === 5, filled },
    materials: {
      ok: materialsOk,
      count: snapshot.materials.length,
      totalPercent: hundredths / 100,
    },
  };
  const missing = Object.values(checks).filter((check) => !check.ok).length;

  return {
    ready: missing === 0,
    missing,
    ...checks,
    certifications: {
      count: snapshot.certifications.length,
      expired: snapshot.certifications.filter(
        (certification) =>
          certificationStatus(certification.expiryDate, today) === 'expired',
      ).length,
    },
    documents: { count: snapshot.documents.length },
    galleryImages: { count: snapshot.gallery.length },
  };
}

/** The fields at fault, for the 422 that refuses a publish. */
export function readinessIssues(readiness: PublishReadiness): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const { details, sustainability, materials } = readiness;
  if (details.missing.includes('description')) {
    issues.push({ path: 'description', message: 'Add a description.' });
  }
  if (details.missing.includes('productionDate')) {
    issues.push({
      path: 'productionDate',
      message: 'Add the production date.',
    });
  }
  if (details.missing.includes('originCountry')) {
    issues.push({
      path: 'originCountryCode',
      message: 'Choose the country of origin.',
    });
  }
  if (!readiness.coverImage.ok) {
    issues.push({ path: 'coverImage', message: 'Add a cover image.' });
  }
  if (!sustainability.ok) {
    issues.push({
      path: 'sustainability',
      message: `Fill in all 5 sustainability figures (${sustainability.filled} of 5 so far).`,
    });
  }
  if (!materials.ok) {
    const now = formatPercent(Math.round(materials.totalPercent * 100));
    issues.push({
      path: 'materials',
      message: `Bring the materials to a total of 100% (now ${now}).`,
    });
  }
  return issues;
}

/** "3 things needed to publish.", as a 422 naming each field. */
export function notReadyError(readiness: PublishReadiness): BusinessRuleError {
  const things = readiness.missing === 1 ? 'thing' : 'things';
  return new BusinessRuleError(
    `${readiness.missing} ${things} needed to publish.`,
    readinessIssues(readiness),
  );
}
