// Runs `source`, the text of a function's body, in the page. In it: `store`, the chat slice's actions as `chat`, the
// ui slice's as `ui`, `arg` as `a`, and await and import() for the app's other modules.
export const run = (page, source, arg) => page.evaluate(async ({ s, a }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');

  return new Function('a', 'store', 'chat', 'ui', `return (async () => { ${s} })();`)(a, store, chat, ui);
}, { s: source, a: arg });
