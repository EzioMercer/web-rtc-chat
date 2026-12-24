import { pause } from './pause.mjs';
import { SHOTS } from './shots.mjs';

// Messages scrolling and pictures loading come to rest: nothing says when.
const REST_MS = 300;

// A screenshot of the page, or of something on it, if they were asked for.
export const shot = async (pageOrLocator, name) => {
  if (SHOTS) {
    await pause(REST_MS);
    await pageOrLocator.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};
