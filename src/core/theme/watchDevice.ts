import { CONTRAST_QUERY, DARK_QUERY, STILL_QUERY } from './config.ts';

// Calls back whenever the device changes between light and dark, its contrast, or whether it asks for less motion.
export const watchDevice = (onChange: () => void) => {
  [DARK_QUERY, CONTRAST_QUERY, STILL_QUERY].forEach((query) => {
    window.matchMedia(query).addEventListener('change', onChange);
  });
};
