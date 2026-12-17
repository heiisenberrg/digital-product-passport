import type { NextRequest } from 'next/server';
import { PdfStore, pdfKey } from '@/features/passports/pdf/pdf-store';
import { pdfFileName } from '@/features/passports/pdf/pdf-text';
import { renderPassportPdf } from '@/features/passports/pdf/render-passport-pdf';
import { lookUpPassport } from '@/features/passports/server';
import { toLocale } from '@/i18n/locale';
import { getLocale } from '@/i18n/server';
import { formatShortDate } from '@/lib/format/date';

/** PDFs made, kept by what they show; a few made at once (see PdfStore). */
const pdfs = new PdfStore();

/**
 * GET /passport/{publicId}/pdf: a passport's live version as an A4 PDF, for
 * anyone with its link, as a download named after the SKU. 404 for an
 * unknown passport and 410 for a withdrawn one: withdrawn passports have no
 * PDF. Made again whenever the passport or the day in its footer changes,
 * so it is never older than the passport; 503 while too many are being made.
 * In the language the link asks for (?lang=en or ?lang=it: PdfButton always
 * names one), else the visitor's saved choice, else English. The error
 * answers stay English, as the API's do.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  const lang = request.nextUrl.searchParams.get('lang');
  const locale = lang === null ? await getLocale() : toLocale(lang);
  try {
    const lookup = await lookUpPassport(publicId);
    if (lookup.kind === 'not-found') {
      return errorResponse(
        404,
        'Passport not found',
        'No passport has this ID.',
      );
    }
    if (lookup.kind === 'withdrawn') {
      return errorResponse(
        410,
        'Passport withdrawn',
        'Withdrawn passports have no PDF.',
      );
    }
    const { passport } = lookup;
    const generatedAt = new Date();
    const pdf = await pdfs.get(
      pdfKey(passport, formatShortDate(generatedAt), locale),
      // The visitor's address (instrumentation.ts added it), so the API
      // counts the PDF's requests against them.
      () =>
        renderPassportPdf(
          passport,
          generatedAt,
          locale,
          request.headers.get('x-forwarded-for') ?? undefined,
        ),
    );
    if (!pdf) {
      return errorResponse(
        503,
        'Too many PDFs at once',
        'Try again in a few seconds.',
        { 'Retry-After': '5' },
      );
    }
    return new Response(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${pdfFileName(passport.product.sku, locale)}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('A passport’s PDF couldn’t be created.', error);
    return errorResponse(
      500,
      'Couldn’t create the PDF',
      'Try again in a moment.',
    );
  }
}

/** An error in the API's shape (RFC 9457 error responses). */
function errorResponse(
  status: number,
  title: string,
  detail: string,
  headers: Record<string, string> = {},
): Response {
  return Response.json(
    { type: 'about:blank', title, status, detail },
    {
      status,
      headers: {
        'Content-Type': 'application/problem+json',
        'Cache-Control': 'no-store',
        ...headers,
      },
    },
  );
}
