import { pdfFileName } from '@/features/passports/pdf/pdf-text';
import { renderPassportPdf } from '@/features/passports/pdf/render-passport-pdf';
import { lookUpPassport } from '@/features/passports/server';

/**
 * GET /passport/{publicId}/pdf: a passport's live version as an A4 PDF, for
 * anyone with its link, as a download named after the SKU. 404 for an
 * unknown passport and 410 for a withdrawn one: withdrawn passports have no
 * PDF. Made on each request, so it is never older than the passport.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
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
    const pdf = await renderPassportPdf(lookup.passport);
    return new Response(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${pdfFileName(lookup.passport.product.sku)}"`,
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
): Response {
  return Response.json(
    { type: 'about:blank', title, status, detail },
    {
      status,
      headers: {
        'Content-Type': 'application/problem+json',
        'Cache-Control': 'no-store',
      },
    },
  );
}
