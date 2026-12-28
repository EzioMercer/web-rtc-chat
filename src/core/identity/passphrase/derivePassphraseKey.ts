import { b64ToBytes } from '../../crypto/b64ToBytes.ts';
import { importAesKey } from '../../crypto/importAesKey.ts';
import { checkWasm } from '../../storage/checkWasm.ts';
import { askWorker } from '../../worker/askWorker.ts';
import type { PassphraseQuestion } from './stretchPassphrase.ts';

const startWorker = () => new Worker(new URL('./passphraseWorker.ts', import.meta.url), { type: 'module' });

// The key made from a passphrase (see stretchPassphrase), in a worker, as it takes long enough to freeze the page; on
// the page where the worker can't run. What it needs is loaded only when a passphrase is used.
export const derivePassphraseKey = async (passphrase: string, salt: string): Promise<CryptoKey> => {
  checkWasm();

  const question: PassphraseQuestion = { passphrase: passphrase.normalize('NFKC'), salt: b64ToBytes(salt) };
  const raw = await askWorker<Uint8Array<ArrayBuffer>>(startWorker, question).catch(async (err: unknown) => {
    console.warn('The passphrase is worked out on the page', err);

    const { stretchPassphrase } = await import('./stretchPassphrase.ts');

    return stretchPassphrase(question);
  });

  const key = await importAesKey(raw);

  raw.fill(0);

  return key;
};
