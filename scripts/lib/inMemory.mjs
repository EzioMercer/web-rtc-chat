// Whether a file of the manual connection's chat is kept in memory.
export const inMemory = (page, id) => page.evaluate(async (fileId) => {
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');

  return memoryFiles.has(memoryFileKey('manual', fileId));
}, id);
