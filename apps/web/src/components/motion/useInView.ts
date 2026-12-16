'use client';

import { type RefCallback, useCallback, useState } from 'react';

/**
 * Whether an element has come into view yet: false until it first does, then
 * true for good (the observer stops). Without IntersectionObserver it's true
 * at once, so nothing waits for news that can't come.
 *
 * Returns a callback ref rather than a ref object: React calls it when the
 * element is attached, which starts the observer, and calls what it returns
 * when the element goes, which stops it. No effect is needed.
 */
export function useInView<T extends Element>({
  rootMargin,
}: { rootMargin?: string } = {}): [ref: RefCallback<T>, inView: boolean] {
  const [inView, setInView] = useState(false);
  const ref = useCallback(
    (element: T | null) => {
      if (!element) return;
      if (typeof IntersectionObserver === 'undefined') {
        setInView(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setInView(true);
            observer.disconnect();
          }
        },
        { rootMargin },
      );
      observer.observe(element);
      return () => observer.disconnect();
    },
    [rootMargin],
  );
  return [ref, inView];
}
