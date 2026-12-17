'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { UploadProgress } from '@/lib/api/client';
import { isCancelled } from '@/lib/files/file-rules';

/** One file in an upload area, as it shows its progress. */
export interface UploadRow {
  id: number;
  name: string;
  size: number;
  /** From 0 to 1. */
  progress: number;
  state: 'waiting' | 'uploading' | 'done';
}

export interface QueueResult<T> {
  /** What each upload answered, in the order the files were given. */
  uploaded: { file: File; answer: T }[];
  failed: { file: File; error: unknown }[];
  cancelled: File[];
}

/**
 * Uploads files one at a time, each with its progress and a Cancel. One at a
 * time keeps a gallery in the order the files were chosen in.
 */
export function useUploadQueue() {
  const [rows, setRows] = useState<UploadRow[]>([]);
  const nextId = useRef(0);
  const controllers = useRef(new Map<number, AbortController>());
  const cancelled = useRef(new Set<number>());
  /** True once the upload area is gone: the queue starts no other file. */
  const stopped = useRef(false);

  // Leaving the page ends the uploads: the file being sent and those waiting.
  useEffect(() => {
    // Set again when React mounts the area once more (Strict Mode in
    // development, or a page Next shows again).
    stopped.current = false;
    const running = controllers.current;
    return () => {
      stopped.current = true;
      for (const controller of running.values()) controller.abort();
    };
  }, []);

  const update = (id: number, change: Partial<UploadRow>) =>
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...change } : row)),
    );

  const start = useCallback(
    async <T>(
      files: File[],
      send: (file: File, progress: UploadProgress) => Promise<T>,
    ): Promise<QueueResult<T>> => {
      const items = files.map((file) => ({ id: nextId.current++, file }));
      setRows(
        items.map(({ id, file }) => ({
          id,
          name: file.name,
          size: file.size,
          progress: 0,
          state: 'waiting',
        })),
      );
      const result: QueueResult<T> = {
        uploaded: [],
        failed: [],
        cancelled: [],
      };

      for (const { id, file } of items) {
        if (stopped.current || cancelled.current.has(id)) {
          result.cancelled.push(file);
          continue;
        }
        const controller = new AbortController();
        controllers.current.set(id, controller);
        update(id, { state: 'uploading' });
        try {
          const answer = await send(file, {
            signal: controller.signal,
            onProgress: (progress) => update(id, { progress }),
          });
          update(id, { state: 'done', progress: 1 });
          result.uploaded.push({ file, answer });
        } catch (error) {
          if (isCancelled(error)) result.cancelled.push(file);
          else result.failed.push({ file, error });
          setRows((current) => current.filter((row) => row.id !== id));
        } finally {
          controllers.current.delete(id);
        }
      }

      setRows([]);
      cancelled.current.clear();
      return result;
    },
    [],
  );

  /** Stops one file: aborted if it is uploading, skipped if it is waiting. */
  const cancel = useCallback((id: number) => {
    cancelled.current.add(id);
    controllers.current.get(id)?.abort();
    setRows((current) => current.filter((row) => row.id !== id));
  }, []);

  return { rows, start, cancel, active: rows.length > 0 };
}
