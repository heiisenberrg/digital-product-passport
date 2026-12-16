/** @vitest-environment happy-dom */
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { PdfButton } from './PdfButton';

const PUBLIC_ID = '9db1a08f-30a1-4b58-95ee-4c3c881184d8';

function pdfResponse(): Response {
  return new Response(new Blob(['%PDF-1.7'], { type: 'application/pdf' }), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="NVK-JKT-2041-passport.pdf"',
    },
  });
}

/** What the browser was asked to save: each link clicked, by its download name. */
let saved: string[];

beforeEach(() => {
  saved = [];
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:passport-pdf');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderButton() {
  return renderWithProviders(
    <PdfButton publicId={PUBLIC_ID} icon={<DescriptionOutlined />}>
      Export PDF
    </PdfButton>,
  );
}

describe('PdfButton', () => {
  it('saves the passport’s PDF under the name the server gives it', async () => {
    const fetch = vi.fn().mockResolvedValue(pdfResponse());
    vi.stubGlobal('fetch', fetch);
    const { user } = renderButton();

    await user.click(screen.getByRole('button', { name: 'Export PDF' }));

    await waitFor(() => expect(saved).toEqual(['NVK-JKT-2041-passport.pdf']));
    expect(fetch).toHaveBeenCalledWith(`/passport/${PUBLIC_ID}/pdf`);
  });

  it('says the PDF is being prepared, keeps focus, and asks only once', async () => {
    let answer: (response: Response) => void = () => {};
    const fetch = vi.fn(
      () => new Promise<Response>((resolve) => (answer = resolve)),
    );
    vi.stubGlobal('fetch', fetch);
    const { user } = renderButton();

    await user.click(screen.getByRole('button', { name: 'Export PDF' }));

    const busy = screen.getByRole('button', { name: 'Preparing PDF…' });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Preparing the PDF…');

    await user.click(busy);
    expect(fetch).toHaveBeenCalledTimes(1);

    answer(pdfResponse());
    expect(
      await screen.findByRole('button', { name: 'Export PDF' }),
    ).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('offers Try again when the PDF can’t be made, and tries again', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(pdfResponse());
    vi.stubGlobal('fetch', fetch);
    const { user } = renderButton();

    await user.click(screen.getByRole('button', { name: 'Export PDF' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Couldn’t create the PDF. Try again.');
    expect(saved).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(saved).toEqual(['NVK-JKT-2041-passport.pdf']));
    expect(fetch).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    );
  });
});
