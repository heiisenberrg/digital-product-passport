/**
 * What an audit log entry says changed: each field with its value before and
 * after, written as the back office shows them ("11.6 kg CO₂e", "14 Mar 2026",
 * "Italy"). Kept as text, so an entry still reads right after a category or
 * country is renamed, or a unit's display changes.
 */
export interface FieldChange {
  /** Lowercase, as in "Changed fields": "carbon footprint", "serial number". */
  field: string;
  /** Null when the field had no value: it was added. */
  before: string | null;
  /** Null when it has none now: it was removed. */
  after: string | null;
}

/** A field's label and its two values, as text. */
export type FieldValues = readonly [
  field: string,
  before: string | null,
  after: string | null,
];

/** The fields whose value differs, in the order given. */
export function changesOf(fields: readonly FieldValues[]): FieldChange[] {
  return fields.flatMap(([field, before, after]) =>
    before === after ? [] : [{ field, before, after }],
  );
}

/** Every field as added (`added`) or as removed (`removed`): a new or deleted thing's values. */
export function valuesOf(
  fields: readonly (readonly [field: string, value: string | null])[],
  as: 'added' | 'removed',
): FieldChange[] {
  return changesOf(
    fields.map(([field, value]) =>
      as === 'added' ? [field, null, value] : [field, value, null],
    ),
  );
}

const NUMBER = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
/** Fixed, as in the web app: en-GB formatting writes September as "Sept". */
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** 1200 → "1,200"; 11.6 → "11.6". */
export function number(value: number | null): string | null {
  return value === null ? null : NUMBER.format(value);
}

/** "2026-03-14" → "14 Mar 2026". Read from the text, so no time zone moves it. */
export function day(value: string | null): string | null {
  if (value === null) return null;
  const [year, month, date] = value.split('-').map(Number);
  return `${date} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}

export function yesNo(value: boolean | null): string | null {
  return value === null ? null : value ? 'yes' : 'no';
}

/** A material line as the editor saves it, with its country's name. */
export interface MaterialLine {
  name: string;
  percentage: number;
  country: string | null;
  isRecyclable: boolean;
}

/**
 * Materials are matched by name, ignoring case: "Recycled polyamide 60% → 62%",
 * a new one with no "before", a removed one with no "after" (listed last). A
 * list whose only change is its order says so in one "order" field.
 */
export function materialChanges(
  before: readonly MaterialLine[],
  after: readonly MaterialLine[],
): FieldChange[] {
  const key = (line: MaterialLine) => line.name.toLowerCase();
  const old = new Map(before.map((line) => [key(line), line]));
  const kept = new Set(after.map(key));
  const changes = changesOf([
    ...after.map((line): FieldValues => {
      const was = old.get(key(line));
      return [line.name, was ? material(was) : null, material(line)];
    }),
    ...before
      .filter((line) => !kept.has(key(line)))
      .map((line): FieldValues => [line.name, material(line), null]),
  ]);
  if (changes.length > 0) return changes;
  return changesOf([['order', names(before), names(after)]]);
}

/** "62% · Italy · recyclable". */
function material(line: MaterialLine): string {
  return [
    `${NUMBER.format(line.percentage)}%`,
    line.country,
    line.isRecyclable ? 'recyclable' : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function names(lines: readonly MaterialLine[]): string {
  return lines.map((line) => line.name).join(', ');
}

/** The five sustainability figures, null where not given. */
export interface Figures {
  carbonFootprintKgCo2e: number | null;
  waterConsumptionLiters: number | null;
  recycledContentPct: number | null;
  repairabilityScore: number | null;
  isRecyclable: boolean | null;
}

export function figureChanges(before: Figures, after: Figures): FieldChange[] {
  const unit = (value: number | null, suffix: string) =>
    value === null ? null : `${number(value)}${suffix}`;
  return changesOf([
    [
      'carbon footprint',
      unit(before.carbonFootprintKgCo2e, ' kg CO₂e'),
      unit(after.carbonFootprintKgCo2e, ' kg CO₂e'),
    ],
    [
      'water consumption',
      unit(before.waterConsumptionLiters, ' litres'),
      unit(after.waterConsumptionLiters, ' litres'),
    ],
    [
      'recycled material',
      unit(before.recycledContentPct, '%'),
      unit(after.recycledContentPct, '%'),
    ],
    [
      'repairability score',
      unit(before.repairabilityScore, ' / 10'),
      unit(after.repairabilityScore, ' / 10'),
    ],
    ['recyclable', yesNo(before.isRecyclable), yesNo(after.isRecyclable)],
  ]);
}
