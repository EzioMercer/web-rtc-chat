import { argon2id } from 'hash-wasm';

export type PassphraseQuestion = { passphrase: string; salt: Uint8Array<ArrayBuffer> };

// 32 bytes made from a passphrase with Argon2id. It is deliberately slow and memory-hungry, so guessing passphrases
// offline is expensive.
export const stretchPassphrase = async ({ passphrase, salt }: PassphraseQuestion): Promise<Uint8Array<ArrayBuffer>> => (
  new Uint8Array(await argon2id({
    password: passphrase,
    salt,
    parallelism: 1,
    iterations: 3,
    memorySize: 64 * 1024,
    hashLength: 32,
    outputType: 'binary',
  }))
);
