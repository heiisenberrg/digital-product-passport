import { displayName } from './files.service.js';

const KEY = 'images/0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b.png';

/** What a browser's UTF-8 name looks like after multipart parsing (Latin-1). */
function asReceived(name: string): string {
  return Buffer.from(name, 'utf8').toString('latin1');
}

describe('displayName', () => {
  it('keeps a plain name', () => {
    expect(displayName('arctic-front.jpg', KEY)).toBe('arctic-front.jpg');
  });

  it('decodes a UTF-8 name that arrived as Latin-1', () => {
    expect(displayName(asReceived('Jäckä – front 🧥.png'), KEY)).toBe(
      'Jäckä – front 🧥.png',
    );
  });

  it('keeps a real Latin-1 name as sent', () => {
    expect(displayName('caf\u00e9.png', KEY)).toBe('café.png');
  });

  it('drops a path some browsers send', () => {
    expect(displayName('C:\\fakepath\\front.png', KEY)).toBe('front.png');
    expect(displayName('photos/2026/front.png', KEY)).toBe('front.png');
  });

  it('removes control characters and outer spaces', () => {
    expect(displayName('  front\u0000\r\n.png ', KEY)).toBe('front.png');
  });

  it('falls back to the storage key’s name when nothing is left', () => {
    expect(displayName('   ', KEY)).toBe(
      '0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b.png',
    );
  });

  it('cuts very long names to 255 characters', () => {
    expect(Array.from(displayName(`${'é'.repeat(300)}.png`, KEY))).toHaveLength(
      255,
    );
  });
});
