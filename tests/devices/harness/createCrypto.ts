import {
  createCipheriv,
  createDecipheriv,
  createECDH,
  createHash,
  createHmac,
  createPrivateKey,
  createPublicKey,
  hkdfSync,
  sign,
  verify,
} from 'node:crypto';

type Bytes = Uint8Array<ArrayBuffer>;
// Kept in the database like a real CryptoKey.
type Key = { type: string; algorithm: { name: string }; raw: Bytes };
type Named = string | { name: string };
type GcmParams = { iv: Bytes; additionalData?: Bytes };
type HkdfParams = { salt: Bytes; info: Bytes };

const TAG = 16;
const EC = { kty: 'EC', crv: 'P-256' };

const bytes = (data: BufferSource): Bytes => new Uint8Array(ArrayBuffer.isView(data)
  ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  : new Uint8Array(data));

const nameOf = (algorithm: Named) => (typeof algorithm === 'string' ? algorithm : algorithm.name);

const b64 = (data: Uint8Array) => Buffer.from(data).toString('base64url');

const makeKey = (type: string, algorithm: Named, raw: Bytes): Key => ({
  type,
  algorithm: { name: nameOf(algorithm) },
  raw,
});

const point = (raw: Bytes) => ({ x: b64(raw.subarray(1, 33)), y: b64(raw.subarray(33, 65)) });

const publicOf = (secret: Bytes) => {
  const pair = createECDH('prime256v1');

  pair.setPrivateKey(secret);

  return bytes(pair.getPublicKey());
};

const privateObject = (secret: Bytes) => createPrivateKey({
  format: 'jwk',
  key: { ...EC, d: b64(secret), ...point(publicOf(secret)) },
});

const buffer = (data: Uint8Array): ArrayBuffer => bytes(data as Bytes).buffer;

// The browser's crypto with keys and numbers from `random`, answering at once: the browser's own takes its time on
// other threads, so a test would run in another order each time. The encryption and signatures are real.
export const createCrypto = (random: () => number) => {
  const fill = <T extends ArrayBufferView>(view: T): T => {
    const out = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);

    for (let i = 0; i < out.length; i += 1) {
      out[i] = Math.floor(random() * 256);
    }

    return view;
  };

  return {
    getRandomValues: fill,
    randomUUID: () => {
      const hex = Buffer.from(fill(new Uint8Array(16))).toString('hex');

      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
    },
    subtle: {
      digest: async (_name: string, data: BufferSource) => buffer(createHash('sha256').update(bytes(data)).digest()),
      importKey: async (format: string, data: BufferSource, algorithm: Named) => {
        if (format !== 'pkcs8') {
          return makeKey(nameOf(algorithm) === 'ECDSA' ? 'public' : 'secret', algorithm, bytes(data));
        }

        const { d = '' } = createPrivateKey({ key: Buffer.from(bytes(data)), format: 'der', type: 'pkcs8' })
          .export({ format: 'jwk' });

        return makeKey('private', algorithm, bytes(Buffer.from(d, 'base64url')));
      },
      generateKey: async (algorithm: Named) => {
        const raw = fill(new Uint8Array(32));

        if (nameOf(algorithm) !== 'ECDSA') {
          return makeKey('secret', algorithm, raw);
        }

        // Any number under the curve's order is a key: this one always is.
        raw[0] = 1;

        return {
          privateKey: makeKey('private', algorithm, raw),
          publicKey: makeKey('public', algorithm, publicOf(raw)),
        };
      },
      exportKey: async (format: string, key: Key) => (format === 'pkcs8'
        ? buffer(privateObject(key.raw).export({ format: 'der', type: 'pkcs8' }))
        : buffer(key.raw)),
      encrypt: async ({ iv, additionalData }: GcmParams, key: Key, data: BufferSource) => {
        const cipher = createCipheriv('aes-256-gcm', key.raw, iv);

        cipher.setAAD(additionalData ?? new Uint8Array());

        return buffer(Buffer.concat([cipher.update(bytes(data)), cipher.final(), cipher.getAuthTag()]));
      },
      decrypt: async ({ iv, additionalData }: GcmParams, key: Key, data: BufferSource) => {
        const sealed = bytes(data);
        const decipher = createDecipheriv('aes-256-gcm', key.raw, iv);

        decipher.setAAD(additionalData ?? new Uint8Array());
        decipher.setAuthTag(sealed.subarray(-TAG));

        return buffer(Buffer.concat([decipher.update(sealed.subarray(0, -TAG)), decipher.final()]));
      },
      sign: async (_algorithm: Named, key: Key, data: BufferSource) => buffer(key.algorithm.name === 'HMAC'
        ? createHmac('sha256', key.raw).update(bytes(data)).digest()
        : sign('sha256', bytes(data), { key: privateObject(key.raw), dsaEncoding: 'ieee-p1363' })),
      verify: async (_algorithm: Named, key: Key, signature: BufferSource, data: BufferSource) => verify(
        'sha256',
        bytes(data),
        { key: createPublicKey({ format: 'jwk', key: { ...EC, ...point(key.raw) } }), dsaEncoding: 'ieee-p1363' },
        bytes(signature),
      ),
      deriveBits: async ({ salt, info }: HkdfParams, key: Key, length: number) => hkdfSync(
        'sha256',
        key.raw,
        salt,
        info,
        length / 8,
      ),
    },
  };
};
