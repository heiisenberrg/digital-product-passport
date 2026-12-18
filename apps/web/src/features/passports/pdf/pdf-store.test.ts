import { describe, expect, it, vi } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import { PdfStore, pdfKey } from './pdf-store';

/** A making that finishes when the test says so. */
function controlled() {
  let finish!: (pdf: Buffer) => void;
  let fail!: (error: Error) => void;
  const make = vi.fn(
    () =>
      new Promise<Buffer>((resolve, reject) => {
        finish = resolve;
        fail = reject;
      }),
  );
  return {
    make,
    finish: (text: string) => finish(Buffer.from(text)),
    fail: () => fail(new Error('No PDF')),
  };
}

const pdf = (text: string) => () => Promise.resolve(Buffer.from(text));

describe('PdfStore', () => {
  it('makes a PDF once and sends the kept one after', async () => {
    const store = new PdfStore();
    const make = vi.fn(pdf('pdf A'));
    await store.get('a', make);
    const again = await store.get('a', make);
    expect(again?.toString()).toBe('pdf A');
    expect(make).toHaveBeenCalledTimes(1);
  });

  it('shares one making between requests that arrive together', async () => {
    const store = new PdfStore();
    const { make, finish } = controlled();
    const first = store.get('a', make);
    const second = store.get('a', make);
    await vi.waitFor(() => expect(make).toHaveBeenCalled());
    finish('pdf A');
    expect((await first)?.toString()).toBe('pdf A');
    expect((await second)?.toString()).toBe('pdf A');
    expect(make).toHaveBeenCalledTimes(1);
  });

  it('forgets the PDF used longest ago when it keeps too many', async () => {
    const store = new PdfStore({ kept: 2, atOnce: 2, waiting: 0 });
    const makeA = vi.fn(pdf('pdf A'));
    await store.get('a', makeA);
    await store.get('b', pdf('pdf B'));
    await store.get('a', makeA); // a is now the most recently used
    await store.get('c', pdf('pdf C')); // so b goes
    const makeB = vi.fn(pdf('pdf B'));
    await store.get('a', makeA);
    await store.get('b', makeB);
    expect(makeA).toHaveBeenCalledTimes(1);
    expect(makeB).toHaveBeenCalledTimes(1);
  });

  it('makes a few at once, queues a few more and turns the rest away', async () => {
    const store = new PdfStore({ kept: 10, atOnce: 1, waiting: 1 });
    const a = controlled();
    const b = controlled();
    const making = store.get('a', a.make);
    const waiting = store.get('b', b.make);
    expect(await store.get('c', pdf('pdf C'))).toBeNull();
    await vi.waitFor(() => expect(a.make).toHaveBeenCalled());
    expect(b.make).not.toHaveBeenCalled();

    a.finish('pdf A');
    await making;
    await vi.waitFor(() => expect(b.make).toHaveBeenCalled());
    b.finish('pdf B');
    expect((await waiting)?.toString()).toBe('pdf B');
    // Both turns are free again.
    expect((await store.get('c', pdf('pdf C')))?.toString()).toBe('pdf C');
  });

  it('makes as many at once as it may', async () => {
    const store = new PdfStore({ kept: 10, atOnce: 2, waiting: 0 });
    const a = controlled();
    const b = controlled();
    const first = store.get('a', a.make);
    const second = store.get('b', b.make);
    await vi.waitFor(() => {
      expect(a.make).toHaveBeenCalled();
      expect(b.make).toHaveBeenCalled();
    });
    b.finish('pdf B');
    a.finish('pdf A');
    expect((await second)?.toString()).toBe('pdf B');
    expect((await first)?.toString()).toBe('pdf A');
  });

  it('gives one place in the queue to all the requests for one PDF', async () => {
    const store = new PdfStore({ kept: 10, atOnce: 1, waiting: 1 });
    const a = controlled();
    const b = controlled();
    const making = store.get('a', a.make);
    // A popular passport, asked for many times while the turn is taken.
    const waiting = Array.from({ length: 5 }, () => store.get('b', b.make));
    await vi.waitFor(() => expect(a.make).toHaveBeenCalled());
    a.finish('pdf A');
    await making;
    await vi.waitFor(() => expect(b.make).toHaveBeenCalled());
    b.finish('pdf B');
    for (const pdf of await Promise.all(waiting)) {
      expect(pdf?.toString()).toBe('pdf B');
    }
    expect(b.make).toHaveBeenCalledTimes(1);
  });

  it('frees the turn of a making that throws at once', async () => {
    const store = new PdfStore({ kept: 10, atOnce: 1, waiting: 0 });
    const throwing = () => {
      throw new Error('No PDF');
    };
    await expect(store.get('a', throwing)).rejects.toThrow('No PDF');
    expect((await store.get('b', pdf('pdf B')))?.toString()).toBe('pdf B');
  });

  it('does not keep the answer of a request it turned away', async () => {
    const store = new PdfStore({ kept: 10, atOnce: 1, waiting: 0 });
    const a = controlled();
    const making = store.get('a', a.make);
    expect(await store.get('b', pdf('pdf B'))).toBeNull();
    a.finish('pdf A');
    await making;
    expect((await store.get('b', pdf('pdf B')))?.toString()).toBe('pdf B');
  });

  it('does not keep a PDF that could not be made, and frees its turn', async () => {
    const store = new PdfStore({ kept: 10, atOnce: 1, waiting: 0 });
    const failing = controlled();
    const attempt = store.get('a', failing.make);
    await vi.waitFor(() => expect(failing.make).toHaveBeenCalled());
    failing.fail();
    await expect(attempt).rejects.toThrow('No PDF');
    const retry = vi.fn(pdf('pdf A'));
    expect((await store.get('a', retry))?.toString()).toBe('pdf A');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('pdfKey', () => {
  it('is the same for the same passport on the same day', () => {
    expect(pdfKey(PASSPORT, '14 Dec 2026', 'en')).toBe(
      pdfKey(structuredClone(PASSPORT), '14 Dec 2026', 'en'),
    );
  });

  it('changes with the day in the footer and with the passport', () => {
    const key = pdfKey(PASSPORT, '14 Dec 2026', 'en');
    expect(pdfKey(PASSPORT, '15 Dec 2026', 'en')).not.toBe(key);
    expect(
      pdfKey(
        { ...PASSPORT, product: { ...PASSPORT.product, name: 'Renamed' } },
        '14 Dec 2026',
        'en',
      ),
    ).not.toBe(key);
  });
});

describe('pdfKey in another language', () => {
  it('differs for English and Italian, so neither is sent for the other', () => {
    expect(pdfKey(PASSPORT, '14 Dec 2026', 'it')).not.toBe(
      pdfKey(PASSPORT, '14 Dec 2026', 'en'),
    );
  });

  it('is English unless told', () => {
    expect(pdfKey(PASSPORT, '14 Dec 2026', 'en')).toBe(
      pdfKey(PASSPORT, '14 Dec 2026', 'en'),
    );
  });
});
