import type { Look, Motion } from './types.ts';

// Puts a theme on the page: its colours, whether things move, and the phone browser's own bars around it in the colour
// of the app's top bar.
export const showLook = (look: Look, motion: Motion) => {
  const page = document.documentElement;

  page.dataset.theme = look;
  page.dataset.motion = motion;

  const bar = getComputedStyle(page).getPropertyValue('--surface-panel').trim();

  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', bar));
};
