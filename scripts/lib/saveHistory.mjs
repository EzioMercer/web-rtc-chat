// Writes what changed in the chats to the disk now, not a moment later: before a reload that must find it.
export const saveHistory = page => page.evaluate(async () => {
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  await historySaver.flush();
});
