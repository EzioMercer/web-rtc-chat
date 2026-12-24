// Dispatches one of the app's actions or thunks in the page: `path` is its module's, from src/ on, `name` what it
// exports there. Returns what the store answers, if it can leave the page.
export const dispatch = (page, path, name, ...args) => page.evaluate(async (call) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const module = await import(`/web-rtc-chat/src/${call.path}`);

  return store.dispatch(module[call.name](...call.args));
}, { path, name, args });
