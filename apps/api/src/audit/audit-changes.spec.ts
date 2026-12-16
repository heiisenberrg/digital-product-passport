import { clientAddress } from '../common/http/request-context.js';
import {
  changesOf,
  day,
  figureChanges,
  type MaterialLine,
  materialChanges,
  number,
  valuesOf,
} from './audit-changes.js';

const line = (
  name: string,
  percentage: number,
  country: string | null = null,
  isRecyclable = false,
): MaterialLine => ({ name, percentage, country, isRecyclable });

describe('audit changes', () => {
  it('keeps only the fields that changed, in order', () => {
    expect(
      changesOf([
        ['name', 'Jacket', 'Shell jacket'],
        ['SKU', 'A-1', 'A-1'],
        ['description', null, 'Waterproof.'],
        ['origin country', 'Italy', null],
      ]),
    ).toEqual([
      { field: 'name', before: 'Jacket', after: 'Shell jacket' },
      { field: 'description', before: null, after: 'Waterproof.' },
      { field: 'origin country', before: 'Italy', after: null },
    ]);
  });

  it('lists a new or removed thing’s values, skipping empty ones', () => {
    const fields = [
      ['issuing authority', 'Textile Exchange'],
      ['expiry date', null],
    ] as const;
    expect(valuesOf(fields, 'added')).toEqual([
      { field: 'issuing authority', before: null, after: 'Textile Exchange' },
    ]);
    expect(valuesOf(fields, 'removed')).toEqual([
      { field: 'issuing authority', before: 'Textile Exchange', after: null },
    ]);
  });

  it('writes days and numbers as the back office does', () => {
    expect(day('2026-09-14')).toBe('14 Sep 2026');
    expect(day('2026-03-02')).toBe('2 Mar 2026');
    expect(day(null)).toBeNull();
    expect(number(1200)).toBe('1,200');
    expect(number(11.6)).toBe('11.6');
    expect(number(7.25)).toBe('7.25');
  });

  it('matches materials by name: changed, added, then removed', () => {
    const before = [
      line('Recycled polyamide (face fabric)', 60, 'Italy', true),
      line('PU coating', 4),
      line('Polyester lining', 36),
    ];
    const after = [
      line('recycled polyamide (face fabric)', 62, 'Italy', true),
      line('Polyester lining', 36),
      line('Elastane (cuffs)', 2),
    ];
    expect(materialChanges(before, after)).toEqual([
      {
        field: 'recycled polyamide (face fabric)',
        before: '60% · Italy · recyclable',
        after: '62% · Italy · recyclable',
      },
      { field: 'Elastane (cuffs)', before: null, after: '2%' },
      { field: 'PU coating', before: '4%', after: null },
    ]);
  });

  it('says when only the materials’ order changed', () => {
    const a = line('Wool', 80);
    const b = line('Nylon', 20);
    expect(materialChanges([a, b], [b, a])).toEqual([
      { field: 'order', before: 'Wool, Nylon', after: 'Nylon, Wool' },
    ]);
  });

  it('writes sustainability figures with their units', () => {
    const none = {
      carbonFootprintKgCo2e: null,
      waterConsumptionLiters: null,
      recycledContentPct: null,
      repairabilityScore: null,
      isRecyclable: null,
    };
    expect(
      figureChanges(
        { ...none, carbonFootprintKgCo2e: 11.6, isRecyclable: false },
        {
          carbonFootprintKgCo2e: 10.9,
          waterConsumptionLiters: 1200,
          recycledContentPct: 45,
          repairabilityScore: 7.5,
          isRecyclable: false,
        },
      ),
    ).toEqual([
      {
        field: 'carbon footprint',
        before: '11.6 kg CO₂e',
        after: '10.9 kg CO₂e',
      },
      { field: 'water consumption', before: null, after: '1,200 litres' },
      { field: 'recycled material', before: null, after: '45%' },
      { field: 'repairability score', before: null, after: '7.5 / 10' },
    ]);
  });
});

describe('client address', () => {
  it('keeps IPv4 and IPv6 addresses, and unwraps IPv4 over IPv6', () => {
    expect(clientAddress('93.44.18.201')).toBe('93.44.18.201');
    expect(clientAddress('::ffff:93.44.18.201')).toBe('93.44.18.201');
    expect(clientAddress('2001:db8::1')).toBe('2001:db8::1');
    expect(clientAddress('::1')).toBe('::1');
  });

  it('drops anything that isn’t an address', () => {
    expect(clientAddress(undefined)).toBeNull();
    expect(clientAddress('')).toBeNull();
    expect(clientAddress('localhost')).toBeNull();
  });
});
