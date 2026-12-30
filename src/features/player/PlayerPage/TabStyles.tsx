import { useLayoutEffect } from 'react';
import { copyStyles } from '../../../core/floating/copyStyles.ts';
import { usePage } from '../../../hooks/usePage.ts';

// Beside a part of the app that was only loaded once the tab was open: its styles come into the tab too, before it is
// seen.
export const TabStyles = () => {
  const page = usePage();

  useLayoutEffect(() => copyStyles(page), [page]);

  return null;
};
