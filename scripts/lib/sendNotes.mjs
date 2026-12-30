// Sends recordings as voice messages, or round video ones (`video`), into the page's chat `key` ('notes': the chat with
// yourself, saved at once). Each: a file as makeWav and makeFilm give it, with its `seconds`; without them it is sent
// as a plain file.
export const sendNotes = (page, key, notes) => page.evaluate(async ({ key, list }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
  const { NoteType } = await import('/web-rtc-chat/src/core/chat/types.ts');

  for (const { name, mimeType, base64, seconds, video } of list) {
    const bytes = Uint8Array.from(atob(base64), letter => letter.charCodeAt(0));
    const wave = Array.from({ length: 48 }, (_, i) => 4 + Math.round(13 * (1 + Math.sin(i * i / 9))));

    await store.dispatch(sendFiles(key, [new File([bytes], name, { type: mimeType })], seconds === undefined
      ? {}
      : { note: {
          type: video ? NoteType.Video : NoteType.Voice,
          duration: seconds * 1000,
          ...(video ? {} : { wave }),
        } }));
  }
}, { key, list: notes.map(({ buffer, ...note }) => ({ ...note, base64: buffer.toString('base64') })) });
