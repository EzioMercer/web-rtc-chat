import { afterEach, describe, expect, it, vi } from 'vitest';
import { unsealBytes } from '../../src/core/crypto/unsealBytes.ts';
import { derivePassphraseKey } from '../../src/core/identity/passphrase/derivePassphraseKey.ts';
import { stretchPassphrase, type PassphraseQuestion } from '../../src/core/identity/passphrase/stretchPassphrase.ts';

// The word "opened", encrypted with the key of this passphrase and salt: a passphrase chosen once must go on opening
// what it locked, so neither what is worked out nor how the passphrase is written down may ever change.
const PASSPHRASE = 'Olá wörld ﬁve';
const SALT = 'AAECAwQFBgcICQoLDA0ODw';
const SEALED = '1e0a263cd941a86637b2c213474a50cc25ab2823c3ff07bd117c7c6328c38b94dee3';

const open = async (key: CryptoKey) => new TextDecoder().decode(
  await unsealBytes(key, new Uint8Array(Buffer.from(SEALED, 'hex'))),
);

// A worker as the browser runs it, doing what passphraseWorker does, or failing.
const fakeWorker = (fails: 'to start' | 'to answer' | null) => {
  const ended = vi.fn();

  class FakeWorker {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: ((event: { preventDefault: () => void; message: string }) => void) | null = null;
    terminate = ended;

    postMessage = (question: PassphraseQuestion) => {
      if (fails === 'to start') {
        queueMicrotask(() => this.onerror?.({ preventDefault: () => undefined, message: 'not downloaded' }));
      } else if (fails === 'to answer') {
        queueMicrotask(() => this.onmessage?.({ data: { error: 'out of memory' } }));
      } else {
        void stretchPassphrase(question).then(answer => this.onmessage?.({ data: { answer } }));
      }
    };
  }

  vi.stubGlobal('Worker', FakeWorker);

  return ended;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('derivePassphraseKey', () => {
  it('a worker makes the key, and is stopped after', async () => {
    const ended = fakeWorker(null);

    expect(await open(await derivePassphraseKey(PASSPHRASE, SALT))).toBe('opened');
    expect(ended).toHaveBeenCalledOnce();
  });

  it.each(['to start', 'to answer'] as const)('the page does it when the worker fails %s', async (how) => {
    const ended = fakeWorker(how);
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(await open(await derivePassphraseKey(PASSPHRASE, SALT))).toBe('opened');
    expect(ended).toHaveBeenCalledOnce();
    expect(warned).toHaveBeenCalledOnce();
  });

  it('and where there are no workers', async () => {
    vi.stubGlobal('Worker', undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await open(await derivePassphraseKey(PASSPHRASE, SALT))).toBe('opened');
  });

  it('another passphrase gives another key', async () => {
    fakeWorker(null);
    await expect(open(await derivePassphraseKey('Olá wörld six', SALT))).rejects.toThrow();
  });
});
