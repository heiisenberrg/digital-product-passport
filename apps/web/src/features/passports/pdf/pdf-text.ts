import { formatShortDate } from '@/lib/format/date';
import { formatNumber } from '@/lib/format/number';
import type { PublicPassport } from '../components/PassportView';

/**
 * The words of the passport's PDF that aren't the passport's own data, kept
 * apart from its layout so they can be tested. Also used by the browser (the
 * download's file name), so nothing here may be server-only.
 */

/** "NVK-JKT-2041-passport.pdf": the SKU, safe in a file name. */
export function pdfFileName(sku: string): string {
  const safe = sku.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${safe || 'product'}-passport.pdf`;
}

/**
 * The file name in a Content-Disposition header, or null:
 * `attachment; filename="NVK-JKT-2041-passport.pdf"`.
 */
export function fileNameFrom(disposition: string | null): string | null {
  const match = disposition?.match(/filename="([^"]+)"/);
  return match?.[1] ?? null;
}

/** Every page's footer: "Generated 13 Dec 2026 from passport version 3 · {link}". */
export function generatedLine(
  generatedAt: Date,
  version: number,
  url: string,
): string {
  return `Generated ${formatShortDate(generatedAt)} from passport version ${version} · ${url}`;
}

/** "Page 1 of 2". */
export function pageOf(page: number, total: number): string {
  return `Page ${page} of ${total}`;
}

/**
 * Text for a narrow box in a monospaced font, cut into lines of `width`
 * characters: an ID or a link has no spaces to wrap at. The lines come back
 * apart, for a <Text> each: a "\n" inside one would pull in a fallback font
 * (Helvetica) for a glyph the IBM Plex fonts don't have.
 */
export function hardWrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (let start = 0; start < text.length; start += width) {
    lines.push(text.slice(start, start + width));
  }
  return lines;
}

type Figures = NonNullable<PublicPassport['sustainability']>;

/** The four figures as the passport page words them: "14.2 kg CO₂e", "86 litres", "76%", "8.4 / 10". */
export function sustainabilityFigures(
  figures: Figures,
): { label: string; value: string }[] {
  const show = (value: number | null, unit: string) =>
    value === null ? 'Not filled in yet' : `${formatNumber(value)}${unit}`;
  return [
    {
      label: 'Carbon footprint',
      value: show(figures.carbonFootprintKgCo2e, ' kg CO₂e'),
    },
    {
      label: 'Water consumption',
      value: show(figures.waterConsumptionLiters, ' litres'),
    },
    {
      label: 'Recycled material',
      value: show(figures.recycledContentPct, '%'),
    },
    {
      label: 'Repairability score',
      value: show(figures.repairabilityScore, ' / 10'),
    },
  ];
}

/** "Yes", "No", or "Not stated" when it was left out (only in a preview). */
export function yesNo(value: boolean | null): string {
  if (value === null) return 'Not stated';
  return value ? 'Yes' : 'No';
}
