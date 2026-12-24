import { createIdentity } from './createIdentity.mjs';
import { openApp } from './openApp.mjs';

// The app opened in a browser of its own (see openApp) with a new identity that has no protection, up to the empty chat
// list.
export const newUser = async (type, name, options) => {
  const opened = await openApp(type, name, options);

  // Another build than the shared one can't be asked for its modules.
  await createIdentity(opened.page, { windows: !options?.url });

  return opened;
};
