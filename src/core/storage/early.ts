// What the very first paint needs, before any of the app's code: the theme and colour chosen, or the page would flash
// in another one. Only localStorage can be read that early (by the script in index.html, under the same key). Not
// encrypted: it is the app's setting, nothing the user wrote. A browser that allows no storage just doesn't keep it.
const THEME_KEY = 'web-rtc-chat:theme';

const attempt = <T>(action: () => T): T | null => {
  try {
    return action();
  } catch {
    return null;
  }
};

export const early = {
  theme: {
    read: (): string | null => attempt(() => localStorage.getItem(THEME_KEY)),
    // null: nothing kept.
    write: (value: string | null) => {
      attempt(() => (value === null ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, value)));
    },
  },
};
