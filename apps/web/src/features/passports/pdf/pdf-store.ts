import { createHash } from 'node:crypto';
import type { Locale } from '@/i18n/locale';
import type { PublicPassport } from '../components/PassportView';

export interface PdfStoreLimits {
  /** PDFs kept; the one used longest ago goes first. About 80–400 KB each. */
  kept: number;
  /** PDFs made at the same time. */
  atOnce: number;
  /** Requests that wait for a turn; one more is turned away. */
  waiting: number;
}

/**
 * The passport PDFs this server has made, and a limit on making them. Anyone
 * with a passport's link can ask for its PDF, and making one keeps the server
 * busy for a moment. So a PDF is kept by what it shows (see pdfKey): asked
 * again, an unchanged passport's PDF is sent as it is, and every request for
 * it shares the first one's making, from the moment it arrives. Only PDFs not
 * made yet take a turn, a few at once; when too many wait already, get()
 * answers null rather than queue without end. A request whose visitor leaves
 * keeps its place: the PDF is made and kept for the next one. Per server
 * process, in memory: a restart starts empty.
 */
export class PdfStore {
  private readonly kept = new Map<string, Promise<Buffer | null>>();
  private making = 0;
  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly limits: PdfStoreLimits = {
      kept: 30,
      atOnce: 2,
      waiting: 8,
    },
  ) {}

  /** The PDF kept under `key`, else made by `make`; null when too busy. */
  get(key: string, make: () => Promise<Buffer>): Promise<Buffer | null> {
    const kept = this.find(key);
    if (kept) return kept;
    const pdf = this.makeInTurn(make);
    this.keep(key, pdf);
    // Not kept when it was turned away or couldn't be made: the next request
    // for it tries again.
    const forget = () => {
      if (this.kept.get(key) === pdf) this.kept.delete(key);
    };
    pdf.then((made) => made ?? forget(), forget);
    return pdf;
  }

  private async makeInTurn(
    make: () => Promise<Buffer>,
  ): Promise<Buffer | null> {
    if (!(await this.takeTurn())) return null;
    try {
      return await make();
    } finally {
      this.endTurn();
    }
  }

  private find(key: string): Promise<Buffer | null> | undefined {
    const pdf = this.kept.get(key);
    if (pdf) {
      // A Map keeps insertion order: the last is the most recently used.
      this.kept.delete(key);
      this.kept.set(key, pdf);
    }
    return pdf;
  }

  private keep(key: string, pdf: Promise<Buffer | null>): void {
    this.kept.set(key, pdf);
    for (const oldest of this.kept.keys()) {
      if (this.kept.size <= this.limits.kept) break;
      this.kept.delete(oldest);
    }
  }

  /** True once it's this request's turn; false when the queue is full. */
  private takeTurn(): Promise<boolean> {
    if (this.making < this.limits.atOnce) {
      this.making += 1;
      return Promise.resolve(true);
    }
    if (this.queue.length >= this.limits.waiting) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => this.queue.push(() => resolve(true)));
  }

  /** Hands the turn to the next request waiting, if any. */
  private endTurn(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.making -= 1;
  }
}

/**
 * What a PDF shows: the passport as the API serves it (verification and
 * expired certifications included), the day in its footer and its language.
 * Any change makes another key, so a kept PDF is never older than its
 * passport, nor sent in the other language.
 */
export function pdfKey(
  passport: PublicPassport,
  day: string,
  locale: Locale = 'en',
): string {
  return createHash('sha256')
    .update(locale)
    .update('\n')
    .update(day)
    .update('\n')
    .update(JSON.stringify(passport))
    .digest('base64url');
}
