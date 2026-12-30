// The app's language changed, by its code, as in Settings.
export const setLanguage = (page, language) => page.evaluate(async (code) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

  await store.dispatch(setLanguage(code));
}, language);
