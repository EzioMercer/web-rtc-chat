import { showConnected } from './showConnected.mjs';

// The manual connection's session moved under the contact `key`, shown as connected, so it acts as that contact's
// connection.
export const moveSession = async (page, key = 'peer') => {
  await page.evaluate(async (id) => {
    const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
    const { closeSession } = await import('/web-rtc-chat/src/core/webrtc/closeSession.ts');
    const own = sessions.get(id);
    const session = sessions.get('manual');

    if (own) {
      closeSession(own);
    }

    sessions.delete('manual');
    session.key = id;
    sessions.set(id, session);
  }, key);
  await showConnected(page, key);
};
