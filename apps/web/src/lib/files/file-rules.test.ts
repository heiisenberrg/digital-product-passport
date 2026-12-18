/** @vitest-environment happy-dom */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/error';
import { fileError, IMAGE_RULE, PDF_RULE, refusalOf } from './file-rules';

const MB = 1024 * 1024;

/** A File of `size` bytes without allocating them. */
function file(name: string, type: string, size = 1000): File {
  const made = new File([], name, { type });
  Object.defineProperty(made, 'size', { value: size });
  return made;
}

function apiError(
  status: number,
  errors?: { path: string; message: string }[],
) {
  return new ApiError({
    type: 'about:blank',
    title: 'Refused',
    status,
    instance: '/x',
    requestId: 'r',
    errors,
  });
}

describe('fileError', () => {
  it.each([
    [file('a.jpg', 'image/jpeg'), IMAGE_RULE],
    [file('a.webp', 'image/webp'), IMAGE_RULE],
    // A browser that can't tell the type: the extension decides.
    [file('a.PNG', ''), IMAGE_RULE],
    [file('a.pdf', 'application/pdf', 20 * MB), PDF_RULE],
  ])('%#: accepts a file the API takes', (chosen, rule) => {
    expect(fileError(chosen, rule, 'en')).toBeNull();
  });

  it.each([
    [
      file('arctic-cover.svg', 'image/svg+xml'),
      IMAGE_RULE,
      'arctic-cover.svg: SVG isn’t accepted.',
    ],
    [
      file('IMG_2041.jpg', 'image/jpeg', 7.2 * MB),
      IMAGE_RULE,
      'IMG_2041.jpg is 7.2 MB; images can be up to 5 MB.',
    ],
    [
      file('photo.gif', 'image/gif'),
      IMAGE_RULE,
      'photo.gif: only JPEG, PNG or WebP images are accepted.',
    ],
    [
      file('care-label.docx', 'application/msword'),
      PDF_RULE,
      'care-label.docx: only PDF files are accepted.',
    ],
    [
      file('spec-sheet.pdf', 'application/pdf', 24 * MB),
      PDF_RULE,
      'spec-sheet.pdf is 24 MB; PDFs can be up to 20 MB.',
    ],
  ])('%#: says why, in the design’s words', (chosen, rule, reason) => {
    expect(fileError(chosen, rule, 'en')).toBe(reason);
  });
});

describe('refusalOf', () => {
  const pdf = file('manual.pdf', 'application/pdf', 2 * MB);

  it('reads a 415 as the wrong type and a 413 as too large', () => {
    expect(refusalOf(pdf, PDF_RULE, apiError(415), 'en')).toBe(
      'manual.pdf: only PDF files are accepted.',
    );
    expect(refusalOf(pdf, PDF_RULE, apiError(413), 'en')).toBe(
      'manual.pdf is 2 MB; PDFs can be up to 20 MB.',
    );
  });

  it('gives the API’s reason for the file, or a plain one', () => {
    const { container } = render(
      refusalOf(
        pdf,
        PDF_RULE,
        apiError(422, [{ path: 'file', message: 'The gallery is full.' }]),
        'en',
      ),
    );
    expect(container).toHaveTextContent('manual.pdf: The gallery is full.');
    expect(
      refusalOf(pdf, PDF_RULE, new TypeError('Failed to fetch'), 'en'),
    ).toBe('manual.pdf: it couldn’t be uploaded.');
  });
});

describe('in Italian', () => {
  it('says why a file is refused, its size in Italian numbers', () => {
    expect(
      fileError(file('IMG_2041.jpg', 'image/jpeg', 7.2 * MB), IMAGE_RULE, 'it'),
    ).toBe(
      'IMG_2041.jpg pesa 7,2 MB; le immagini possono pesare al massimo 5 MB.',
    );
    expect(
      fileError(file('care-label.docx', 'application/msword'), PDF_RULE, 'it'),
    ).toBe('care-label.docx: sono accettati solo file PDF.');
    expect(
      fileError(file('arctic-cover.svg', 'image/svg+xml'), IMAGE_RULE, 'it'),
    ).toBe('arctic-cover.svg: i file SVG non sono accettati.');
  });

  it('says why the API refused one, keeping the API’s own reason', () => {
    const pdf = file('manual.pdf', 'application/pdf', 2 * MB);
    expect(refusalOf(pdf, PDF_RULE, apiError(413), 'it')).toBe(
      'manual.pdf pesa 2 MB; i PDF possono pesare al massimo 20 MB.',
    );
    expect(
      refusalOf(pdf, PDF_RULE, new TypeError('Failed to fetch'), 'it'),
    ).toBe('manual.pdf: non è stato possibile caricarlo.');
    const { container } = render(
      refusalOf(
        pdf,
        PDF_RULE,
        apiError(422, [{ path: 'file', message: 'The gallery is full.' }]),
        'it',
      ),
    );
    expect(container).toHaveTextContent('manual.pdf: The gallery is full.');
    // The API's sentence is English on an Italian page: marked so, for
    // screen readers (WCAG 3.1.2).
    expect(screen.getByText('The gallery is full.')).toHaveAttribute(
      'lang',
      'en',
    );
  });
});
