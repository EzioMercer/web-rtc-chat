// A browser window for a test. In WebKit an ordinary test context is like Safari's private window: it gives no file
// storage, so the app would save in IndexedDB instead of SQLite. There the window gets a profile of its own on disk
// instead, like a normal Safari window; it is deleted when the script ends.
import { tempDir } from './lib/tempDir.mjs';

export const newContext = async (browser, options = {}) => {
  const type = browser.browserType();

  if (type.name() !== 'webkit') {
    return browser.newContext(options);
  }

  const context = await type.launchPersistentContext(tempDir('webkit'), options);
  // It runs in a browser of its own: closing the test's browser closes it too, as it would an ordinary context.
  const close = browser.close.bind(browser);

  browser.close = async (...args) => {
    await context.close().catch(() => undefined);

    return close(...args);
  };

  // It opens with a blank page, and closing its last page closes it: that page is the first one a test opens.
  let blank = context.pages()[0];
  const newPage = context.newPage.bind(context);

  context.newPage = () => {
    const page = blank;

    blank = undefined;

    return page ? Promise.resolve(page) : newPage();
  };

  return context;
};
