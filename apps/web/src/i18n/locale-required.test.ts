import type { ComponentProps } from 'react';
import { describe, expectTypeOf, it, vi } from 'vitest';
import {
  axisLabels,
  dayMonthOf,
  shortWeekdayOf,
  weekdayOf,
} from '@/features/analytics/chart';
import {
  actionSummary,
  activity,
  historyPhrase,
} from '@/features/audit/describe';
import { passwordError } from '@/features/auth/passwords';
import type { PassportView } from '@/features/passports/components/PassportView';
import type { PassportPdf } from '@/features/passports/pdf/PassportPdf';
import { pdfKey } from '@/features/passports/pdf/pdf-store';
import {
  generatedLine,
  pageOf,
  pdfFileName,
  sustainabilityFigures,
  yesNo,
} from '@/features/passports/pdf/pdf-text';
import { renderPassportPdf } from '@/features/passports/pdf/render-passport-pdf';
import { documentName } from '@/features/products/api';
import {
  blockedItems,
  formatPercent,
  optionalRows,
  requiredRows,
  thingsNeeded,
} from '@/features/products/readiness';
import { sectionLabel } from '@/features/products/sections';
import { diffPassports } from '@/features/versions/diff';
import { fileError, refusalOf } from '@/lib/files/file-rules';
import type { Locale } from './locale';

// The PDF's helpers are for the server (a Client Component may not import
// them); a test may.
vi.mock('server-only', () => ({}));

/**
 * Every shared helper that words or formats something takes the language as a
 * required argument: a caller that forgets it doesn't compile, rather than
 * showing English inside an Italian screen. These checks are made by the
 * compiler (`pnpm typecheck` fails if one of them gets a default again).
 */
describe('the language a shared helper words things in', () => {
  it('is a required argument', () => {
    expectTypeOf(fileError).parameter(2).toEqualTypeOf<Locale>();
    expectTypeOf(refusalOf).parameter(3).toEqualTypeOf<Locale>();
    expectTypeOf(passwordError).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(diffPassports).parameter(2).toEqualTypeOf<Locale>();
    expectTypeOf(actionSummary).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(historyPhrase).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(activity).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(formatPercent).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(thingsNeeded).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(requiredRows).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(optionalRows).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(blockedItems).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(sectionLabel).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(documentName).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(pdfFileName).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(generatedLine).parameter(3).toEqualTypeOf<Locale>();
    expectTypeOf(pageOf).parameter(2).toEqualTypeOf<Locale>();
    expectTypeOf(sustainabilityFigures).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(yesNo).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(pdfKey).parameter(2).toEqualTypeOf<Locale>();
    expectTypeOf(renderPassportPdf).parameter(2).toEqualTypeOf<Locale>();
    expectTypeOf(weekdayOf).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(shortWeekdayOf).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(dayMonthOf).parameter(1).toEqualTypeOf<Locale>();
    expectTypeOf(axisLabels).parameter(1).toEqualTypeOf<Locale>();
  });

  it('is a required prop of the passport page and its PDF', () => {
    expectTypeOf<
      ComponentProps<typeof PassportView>['locale']
    >().toEqualTypeOf<Locale>();
    expectTypeOf<
      ComponentProps<typeof PassportPdf>['locale']
    >().toEqualTypeOf<Locale>();
  });
});
