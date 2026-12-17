/** @vitest-environment happy-dom */
import Box from '@mui/material/Box';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cssOf } from '@/test/css';
import { DrawIn } from './DrawIn';
import { MOTION_OK } from './motion';

/** The cover over the image before it has loaded. */
const COVERED = 'clip-path:inset(0 0 100% 0)';

function show() {
  render(
    <DrawIn>
      <Box component="img" src="/qr.png" alt="QR code" />
    </DrawIn>,
  );
  const image = screen.getByRole('img', { name: 'QR code' });
  return { image, box: image.parentElement! };
}

describe('DrawIn', () => {
  it('keeps its image covered until it has loaded, only where motion may play', () => {
    const { box } = show();
    const css = cssOf(box);

    expect(css).toContainEqual(expect.stringContaining(COVERED));
    // With "reduce motion", or printed, the image is simply there.
    for (const rule of css.filter((rule) => rule.includes('clip-path'))) {
      expect(rule.startsWith(MOTION_OK)).toBe(true);
    }
    expect(css.join('\n')).not.toContain('dpp-draw-in');
  });

  it('draws the image in, from the top, once it has loaded', () => {
    const { image, box } = show();
    fireEvent.load(image);
    const css = cssOf(box);

    expect(css.join('\n')).not.toContain(COVERED);
    expect(css).toContainEqual(
      expect.stringMatching(/animation:dpp-draw-in 450ms [^;]* 0ms both/),
    );
    for (const rule of css.filter((rule) => rule.includes('animation'))) {
      expect(rule.startsWith(MOTION_OK)).toBe(true);
    }
  });

  it('uncovers an image that fails to load too', () => {
    const { image, box } = show();
    fireEvent.error(image);

    expect(cssOf(box).join('\n')).not.toContain(COVERED);
  });
});
