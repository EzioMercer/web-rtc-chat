// How many pieces of a file of the manual connection's chat are saved on the device.
export const savedPieces = (page, id) => page.evaluate(async (fileId) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
  const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');
  const blobs = await data.blobs();
  const place = await kv.get('store') ?? 0;
  let count = 0;

  for (const { blob } of (await data.attachments()).filter(a => a.chat === 'manual' && a.message === fileId)) {
    const row = blobs.find(b => b.id === blob);

    count += row ? await fileStore.have({ blob, size: row.size, count: row.count }, place) : 0;
  }

  return count;
}, id);
