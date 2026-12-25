import { useAnnouncements } from '../useAnnouncements.ts';

// What is new, told while the app is open. A part of its own, so nothing else is drawn again for it.
export const News = () => {
  useAnnouncements();

  return null;
};
