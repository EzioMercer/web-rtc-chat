import { FRESH_PARAM } from './config.ts';

// The app opened as asked (see reloadApp): from now on its address is the ordinary one again.
export const forgetFresh = () => {
  const address = new URL(window.location.href);

  if (address.searchParams.has(FRESH_PARAM)) {
    address.searchParams.delete(FRESH_PARAM);
    window.history.replaceState(window.history.state, '', address);
  }
};
