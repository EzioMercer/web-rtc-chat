type Options = { password: string; salt: Uint8Array };

// In place of Argon2id, which is slow on purpose: a password's key, here only another one for another password or salt.
export const argon2id = async ({ password, salt }: Options): Promise<Uint8Array> => new Uint8Array(
  await crypto.subtle.digest('SHA-256', new Uint8Array([...new TextEncoder().encode(password), 0, ...salt])),
);
