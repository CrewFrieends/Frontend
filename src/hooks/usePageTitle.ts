import { useEffect } from 'react';

/**
 * WCAG 2.4.2 (Page Titled — Level A):
 * Updates document.title dynamically on every route so screen readers announce the active view.
 */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
