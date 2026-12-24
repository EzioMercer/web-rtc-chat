// The manual chat opened as if connected (without a connection it shows its setup instead), to draw it.
export const showManual = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
  const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');

  store.dispatch(ui.conversationSelected('manual'));
  store.dispatch(manual.connected([]));
});
