import { TAB_LOOK_MS } from './config.ts';

const pageOf = (tab: Window) => {
  try {
    return tab.document;
  } catch {
    // Someone went to another site in it.
    return null;
  }
};

// The page an opened tab shows once it has left `before` and is there whole; null: the tab was closed, or went to
// another site.
export const nextPage = async (tab: Window, before: Document): Promise<Document | null> => {
  while (!tab.closed) {
    const page = pageOf(tab);

    if (!page || (page !== before && page.readyState === 'complete')) {
      return page;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, TAB_LOOK_MS);
    });
  }

  return null;
};
