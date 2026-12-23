import { CONTRAST_QUERY, DARK_QUERY } from './config.ts';

// Calls back whenever the device changes between light and dark or its contrast.
export const watchDevice = (onChange: () => void) => {
  [DARK_QUERY, CONTRAST_QUERY].forEach(query => window.matchMedia(query).addEventListener('change', onChange));
};
