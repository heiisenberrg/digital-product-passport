'use client';

import { useEffect } from 'react';

/**
 * While a form has unsaved changes, reloading or closing the tab asks first.
 * Links inside the app don't need to: Next keeps a page you leave, hidden,
 * with what was typed in it, and shows it again when you come back.
 */
export function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}
