import styles from './Hidden.module.css';

// Screen readers notice words that change in a place they already know: the words come this long after it (ms).
const KNOWN_AFTER_MS = 100;

// How long the words stay there (ms).
const KEPT_MS = 10_000;

// Read out by screen readers now, wherever the focus is: what happens by itself and shows elsewhere on the page (a
// message comes, a call rings). `urgent` interrupts what is being read.
export const announce = (text: string, urgent = false) => {
  const place = document.createElement('div');

  place.className = styles.hidden;
  place.setAttribute('aria-live', urgent ? 'assertive' : 'polite');
  // While a window is open, the rest of the page is out of reach, also for screen readers.
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(place);

  window.setTimeout(() => {
    place.textContent = text;
  }, KNOWN_AFTER_MS);

  window.setTimeout(() => place.remove(), KEPT_MS);
};
