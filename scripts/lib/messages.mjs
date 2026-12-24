// A chat's messages as the app has them; without `key`, the manual connection's.
export const messages = (page, key = 'manual') => page.evaluate(async (id) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().chat.conversations[id] ?? [];
}, key);
