// What Tab would stop at inside a message.
const CONTROLS = 'a[href], button, input, video, audio, [tabindex]';

// Kept while a control is out of Tab's way: the tabindex it had ('' for none).
const KEPT = 'tab';

const setAside = (control: HTMLElement) => {
  if (control.tabIndex >= 0 && control.dataset[KEPT] === undefined) {
    control.dataset[KEPT] = control.getAttribute('tabindex') ?? '';
    control.tabIndex = -1;
  }
};

const giveBack = (control: HTMLElement) => {
  const had = control.dataset[KEPT];

  if (had === undefined) {
    return;
  }

  delete control.dataset[KEPT];

  if (had) {
    control.setAttribute('tabindex', had);
  } else {
    control.removeAttribute('tabindex');
  }
};

// Every message in a list, in order.
export const messagesIn = (list: HTMLElement) => [...list.querySelectorAll<HTMLElement>('[data-id]')];

// Hundreds of messages, each with links and buttons, as one stop for Tab: `current` (without one, the newest), the
// links and buttons in it, and its day's label. Drawn anew or not, the rest are out of Tab's way; the arrows go
// between messages (see useMessageKeys). Returns the message Tab stops at.
export const setTabStops = (list: HTMLElement, current: HTMLElement | null) => {
  const messages = messagesIn(list);
  const stop = current && messages.includes(current) ? current : messages.at(-1) ?? null;

  messages.forEach((message) => {
    const tabIndex = message === stop ? 0 : -1;

    if (message.getAttribute('tabindex') !== String(tabIndex)) {
      message.tabIndex = tabIndex;
    }
  });

  const day = stop?.closest('section');

  list.querySelectorAll<HTMLElement>(CONTROLS).forEach((control) => {
    const message = control.closest<HTMLElement>('[data-id]');

    if (message === control || !control.closest('section')) {
      return;
    }

    if (message ? message === stop : control.closest('section') === day) {
      giveBack(control);
    } else {
      setAside(control);
    }
  });

  return stop;
};
