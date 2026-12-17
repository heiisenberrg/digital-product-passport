import { inflateSync } from 'node:zlib';
import { placeholderPdf, placeholderPng, rgbOf } from './files.js';

describe('placeholderPng', () => {
  const size = 120;
  const png = placeholderPng('#C8442F', size);

  /** The pixel at (x, y), read back from the IDAT chunk. */
  function pixel(x: number, y: number): number[] {
    const length = png.readUInt32BE(33);
    expect(png.toString('latin1', 37, 41)).toBe('IDAT');
    const rows = inflateSync(png.subarray(41, 41 + length));
    expect(rows.length).toBe((size * 3 + 1) * size);
    const at = y * (size * 3 + 1) + 1 + x * 3;
    return [rows[at] ?? -1, rows[at + 1] ?? -1, rows[at + 2] ?? -1];
  }

  it('is a PNG of the size asked for', () => {
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    expect(png.toString('latin1', 12, 16)).toBe('IHDR');
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
    expect(png.toString('latin1', png.length - 8, png.length - 4)).toBe('IEND');
  });

  it('shows the colour in the middle on a pale backdrop', () => {
    const [r, g, b] = rgbOf('#C8442F');
    const middle = pixel(size / 2 + 10, size / 2 + 10);
    expect(Math.abs((middle[0] ?? 0) - r)).toBeLessThan(20);
    expect(Math.abs((middle[1] ?? 0) - g)).toBeLessThan(20);
    expect(Math.abs((middle[2] ?? 0) - b)).toBeLessThan(20);
    expect(pixel(2, 2).every((channel) => channel > 200)).toBe(true);
  });

  it('refuses something that isn’t a colour', () => {
    expect(() => rgbOf('red')).toThrow('Not a colour: red');
  });
});

describe('placeholderPdf', () => {
  const pdf = placeholderPdf('OEKO-TEX (Standard) 100', [
    'Issued by TÜV SÜD',
    'bluesign® product',
  ]);
  const text = pdf.toString('latin1');

  it('is a PDF whose cross-references point at its objects', () => {
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.endsWith('%%EOF\n')).toBe(true);
    const startxref = Number(/startxref\n(\d+)\n/.exec(text)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((match) =>
      Number(match[1]),
    );
    expect(offsets).toHaveLength(7);
    offsets.forEach((offset, index) => {
      expect(text.slice(offset).startsWith(`${index + 1} 0 obj\n`)).toBe(true);
    });
  });

  it('writes Latin-1 text, escaping parentheses', () => {
    expect(text).toContain('(OEKO-TEX \\(Standard\\) 100) Tj');
    expect(text).toContain('(Issued by TÜV SÜD) Tj');
    const length = Number(/\/Length (\d+) >>/.exec(text)?.[1]);
    const start = text.indexOf('stream\n') + 'stream\n'.length;
    expect(text.slice(start + length)).toMatch(/^\nendstream/);
  });

  it('folds typography to ASCII and shows other text it can’t as "?"', () => {
    // Names come from the database as an admin typed them.
    const typed = placeholderPdf('Care – repair — guide', [
      'Maison’s ‘Atelier’ “Nord”…',
      'Ōsaka 東京 🧵',
    ]).toString('latin1');

    expect(typed).toContain('(Care - repair - guide) Tj');
    expect(typed).toContain(`(Maison's 'Atelier' "Nord"...) Tj`);
    expect(typed).toContain('(?saka ?? ?) Tj');
  });
});
