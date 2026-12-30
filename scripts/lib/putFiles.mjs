// Puts files into a contact's chat, whole and in this session's memory, in order. Each: its `name`, `mimeType` and
// `buffer`, and anything else of its message (`from: 'me'`, `frame`); its id is `p.<name>`. With a `status`, or
// without a buffer, it stays on its way (`transferred`).
export const putFiles = (page, chatKey, files) => page.evaluate(async ({ key, list }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');

  for (const [i, { name, mimeType, base64, status, ...more }] of list.entries()) {
    const id = `p.${name}`;
    const bytes = base64 === null ? null : Uint8Array.from(atob(base64), letter => letter.charCodeAt(0));
    const blob = bytes && new Blob([bytes], { type: mimeType });
    const url = blob && URL.createObjectURL(blob);

    store.dispatch(chat.fileAdded({ key, file: {
      id,
      from: 'peer',
      name,
      size: blob?.size ?? 5_000_000,
      mime: mimeType,
      url: status === undefined ? null : url,
      transferred: 0,
      status: status ?? 0,
      at: Date.now() - (list.length - i) * 1000,
      ...more,
    } }));

    if (blob) {
      memoryFiles.set(memoryFileKey(key, id), blob);
    }

    if (blob && status === undefined) {
      store.dispatch(chat.fileCompleted({ key, id, url }));
    }
  }
}, {
  key: chatKey,
  list: files.map(({ buffer, ...file }) => ({ ...file, base64: buffer?.toString('base64') ?? null })),
});
