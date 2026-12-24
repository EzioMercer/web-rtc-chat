// The stylesheets of files loaded later that couldn't be had (a link without a sheet) are asked for once more. The
// build's own loading never does: at the next try it takes the link that failed for a loaded one, and the window would
// show without its style. Only the app's own: a browser extension's stylesheet may never answer. Throws when one still
// can't be had.
export const loadMissingStyles = async (): Promise<void> => {
  const own = `link[rel="stylesheet"][href^="${import.meta.env.BASE_URL}assets/"]`;
  const missing = [...document.querySelectorAll<HTMLLinkElement>(own)].filter(link => !link.sheet);

  await Promise.all(missing.map(async (link) => {
    const again = link.cloneNode() as HTMLLinkElement;

    try {
      await new Promise((resolve, reject) => {
        again.onload = resolve;
        again.onerror = () => reject(new Error(`${link.href} could not be loaded`));
        document.head.append(again);
      });
    } catch (err) {
      again.remove();
      throw err;
    }

    // It can also have been on its way still, and here by now.
    if (!link.sheet) {
      link.remove();
    }
  }));
};
