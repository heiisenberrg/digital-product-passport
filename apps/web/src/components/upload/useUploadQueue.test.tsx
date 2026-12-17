/** @vitest-environment happy-dom */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { UploadProgress } from '@/lib/api/client';
import { type QueueResult, useUploadQueue } from './useUploadQueue';

const images = (...names: string[]) =>
  names.map((name) => new File(['x'], name, { type: 'image/png' }));

/** Sends a file in a moment, or fails as cancelled if its signal aborts first. */
const sender = () =>
  vi.fn(
    (file: File, { signal }: UploadProgress) =>
      new Promise<string>((resolve, reject) => {
        const sent = setTimeout(() => resolve(file.name), 5);
        signal?.addEventListener('abort', () => {
          clearTimeout(sent);
          reject(new DOMException('The upload was cancelled.', 'AbortError'));
        });
      }),
  );

describe('useUploadQueue', () => {
  it('uploads the files one at a time, in order', async () => {
    const send = sender();
    const { result } = renderHook(() => useUploadQueue());

    let queue!: Promise<QueueResult<string>>;
    act(() => {
      queue = result.current.start(images('a.png', 'b.png'), send);
    });

    expect((await queue).uploaded.map(({ answer }) => answer)).toEqual([
      'a.png',
      'b.png',
    ]);
  });

  it('stops the whole queue when the upload area goes away, not only the file being sent', async () => {
    const send = sender();
    const { result, unmount } = renderHook(() => useUploadQueue());

    let queue!: Promise<QueueResult<string>>;
    act(() => {
      queue = result.current.start(
        images('a.png', 'b.png', 'c.png', 'd.png'),
        send,
      );
    });
    unmount();
    const { uploaded, cancelled } = await queue;

    expect(send).toHaveBeenCalledTimes(1);
    // Nothing uploaded, so the form has nothing to announce.
    expect(uploaded).toEqual([]);
    expect(cancelled.map((file) => file.name)).toEqual([
      'a.png',
      'b.png',
      'c.png',
      'd.png',
    ]);
  });

  it('keeps going through Strict Mode’s extra mount in development', async () => {
    const send = sender();
    const { result } = renderHook(() => useUploadQueue(), {
      reactStrictMode: true,
    });

    let queue!: Promise<QueueResult<string>>;
    act(() => {
      queue = result.current.start(images('a.png', 'b.png'), send);
    });

    expect((await queue).uploaded).toHaveLength(2);
  });
});
