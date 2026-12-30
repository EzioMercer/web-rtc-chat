import { join } from 'node:path';

const LIBRARY = join(import.meta.dirname, '../../node_modules/mediabunny/dist/bundles/mediabunny.min.mjs');
// Nobody answers there: only this page is asked for.
const HERE = 'http://localhost/film/';

// Browsers give their encoder only to pages like this one, not to an empty one.
export const filmPage = async (browser) => {
  const page = await browser.newPage();

  await page.route(`${HERE}**`, route => (route.request().url() === HERE
    ? route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    : route.fulfill({ contentType: 'text/javascript', path: LIBRARY })));
  await page.goto(HERE);

  return page;
};
