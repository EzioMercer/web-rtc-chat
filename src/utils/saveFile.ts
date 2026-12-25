// How long the download's address is kept: the browser has read the file by then.
const KEEP_MS = 60_000;

// Saves a file to the device's downloads under a name. It goes as plain bytes, whatever is in it, so the browser only
// saves it, never shows it.
export const saveFile = (name: string, parts: BlobPart[]) => {
  const url = URL.createObjectURL(new Blob(parts, { type: 'application/octet-stream' }));
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
};
