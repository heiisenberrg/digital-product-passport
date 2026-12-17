/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IMAGE_RULE } from '@/lib/files/file-rules';
import { renderWithProviders } from '@/test/render';
import { DropZone, type DropZoneProps } from './DropZone';

const COVER: Omit<DropZoneProps, 'onFiles'> = {
  rule: IMAGE_RULE,
  prompt: 'Drag an image here or',
  choose: 'choose a file',
  purpose: 'for the cover image',
  chooseId: 'cover-choose',
};

const file = (name: string, type: string) => new File(['x'], name, { type });

describe('DropZone', () => {
  it('offers a real button named for what the file is for', () => {
    renderWithProviders(<DropZone {...COVER} onFiles={vi.fn()} />);
    expect(
      screen.getByRole('button', {
        name: 'Choose a file for the cover image',
      }),
    ).toBeEnabled();
    expect(screen.getByText(IMAGE_RULE.hint)).toBeInTheDocument();
  });

  it('hands every chosen file to the caller, in order, even one it will refuse', async () => {
    const onFiles = vi.fn();
    const { container } = renderWithProviders(
      <DropZone {...COVER} multiple onFiles={onFiles} />,
    );
    // The browser's picker would hide the GIF; a drop wouldn't.
    const user = userEvent.setup({ applyAccept: false });
    const input = container.querySelector('input[type="file"]');
    await user.upload(input as HTMLInputElement, [
      file('front.png', 'image/png'),
      file('logo.gif', 'image/gif'),
    ]);
    expect(onFiles).toHaveBeenCalledTimes(1);
    expect(
      (onFiles.mock.calls[0]?.[0] as File[]).map((chosen) => chosen.name),
    ).toEqual(['front.png', 'logo.gif']);
  });

  it('shows each file’s progress while it uploads, with a Cancel', async () => {
    const onCancel = vi.fn();
    const { user } = renderWithProviders(
      <DropZone
        {...COVER}
        onFiles={vi.fn()}
        onCancel={onCancel}
        uploads={[
          {
            id: 7,
            name: 'front.png',
            size: 2048,
            progress: 0.42,
            state: 'uploading',
          },
        ]}
      />,
    );
    expect(
      screen.getByRole('progressbar', { name: 'Uploading front.png' }),
    ).toHaveAttribute('aria-valuenow', '42');
    expect(screen.getByText('42%')).toBeInTheDocument();
    // The choose link gives way to the progress.
    expect(
      screen.queryByRole('button', { name: /choose a file/i }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Cancel uploading front.png' }),
    );
    expect(onCancel).toHaveBeenCalledWith(7);
  });

  it('offers no Cancel once the whole file is sent: the API is saving it', () => {
    const sent = {
      id: 7,
      name: 'front.png',
      size: 2048,
      progress: 1,
      state: 'uploading' as const,
    };
    const { unmount } = renderWithProviders(
      <DropZone
        {...COVER}
        onFiles={vi.fn()}
        onCancel={vi.fn()}
        uploads={[sent]}
      />,
    );
    expect(screen.getByText('Saving…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull();
    unmount();

    renderWithProviders(
      <DropZone
        {...COVER}
        onFiles={vi.fn()}
        onCancel={vi.fn()}
        uploads={[sent]}
      />,
      { locale: 'it' },
    );
    expect(screen.getByText('Salvataggio…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /annulla/i })).toBeNull();
  });

  it('says why files were refused, as an alert, and offers another choice', () => {
    renderWithProviders(
      <DropZone
        {...COVER}
        onFiles={vi.fn()}
        rejections={['logo.gif: only JPEG, PNG or WebP images are accepted']}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'logo.gif: only JPEG, PNG or WebP images are accepted',
    );
    expect(
      screen.getByRole('button', {
        name: 'Choose another file for the cover image',
      }),
    ).toBeInTheDocument();
  });

  it('gives focus back to the choose link when the uploads end', () => {
    const uploading = [
      {
        id: 1,
        name: 'front.png',
        size: 2048,
        progress: 1,
        state: 'done' as const,
      },
    ];
    const { rerender } = renderWithProviders(
      <DropZone {...COVER} onFiles={vi.fn()} uploads={uploading} />,
    );
    expect(document.activeElement).toBe(document.body);
    rerender(<DropZone {...COVER} onFiles={vi.fn()} uploads={[]} />);
    expect(
      screen.getByRole('button', {
        name: 'Choose a file for the cover image',
      }),
    ).toHaveFocus();
  });
});
