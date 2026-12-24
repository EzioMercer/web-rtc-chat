export const randomBytes = (length: number): Uint8Array => crypto.getRandomValues(new Uint8Array(length));

export const bytesToHex = (bytes: Uint8Array): string => Array.from(bytes, byte => byte.toString(16).padStart(2, '0'))
  .join('');
