// Adds a contact with a key of its own to the page's identity. `contact`: its id, its name and anything else that
// differs from a plain one. Nothing connects to it, but with the id 'manual' the manual connection's chat is this
// contact's: saved and listed like any other.
export const addContact = (page, contact) => page.evaluate(async (fields) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const { sessionStatusChanged } = await import('/web-rtc-chat/src/store/sessions/sessionsSlice.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');
  const key = await newContactKey();

  contactKeys.set(fields.id, key);
  store.dispatch(contactAdded({
    favourite: false,
    blocked: false,
    archived: false,
    verified: true,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: [fields.id.padEnd(43, 's')],
    sendSecret: fields.id.padEnd(43, 's'),
    lastConnected: null,
    ...fields,
  }));

  // Shown as connected, or the app would try to reach them, as whoever something waits for (see connectWaiting), and
  // replace the manual connection.
  if (fields.id === 'manual') {
    store.dispatch(sessionStatusChanged({ key: 'manual', status: SessionStatus.Connected }));
  }
}, contact);
