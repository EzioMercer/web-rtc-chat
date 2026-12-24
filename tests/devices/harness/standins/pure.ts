import { bytesToHex, randomBytes } from './bytes.ts';

// In place of nostr-tools' keys and signatures, which take milliseconds each: a key's public half is made from it by
// a few multiplications. Nothing here is secret; what the relays may see is tested in the browser.
export const getPublicKey = (secret: Uint8Array): string => {
  const out = new Uint32Array(8).fill(0x811C9DC5);

  secret.forEach((byte, i) => {
    out.forEach((word, n) => {
      out[n] = Math.imul(word ^ (byte + i * 31 + n * 257), 0x01000193) ^ (word >>> 13);
    });
  });

  return bytesToHex(new Uint8Array(out.buffer));
};

export const generateSecretKey = (): Uint8Array => randomBytes(32);

export const finalizeEvent = <T extends object>(template: T, secret: Uint8Array) => ({
  ...template,
  id: bytesToHex(randomBytes(32)),
  pubkey: getPublicKey(secret),
});
