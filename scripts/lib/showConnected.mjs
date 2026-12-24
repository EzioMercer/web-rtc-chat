// The contact shown as connected: opening its chat then doesn't try the relays, which would replace the manual
// connection.
export const showConnected = (page, key) => page.evaluate(async (id) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sessionStatusChanged } = await import('/web-rtc-chat/src/store/sessions/sessionsSlice.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');

  store.dispatch(sessionStatusChanged({ key: id, status: SessionStatus.Connected }));
}, key);
