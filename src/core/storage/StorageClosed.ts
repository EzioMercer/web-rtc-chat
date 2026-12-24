// The browser didn't open its storage. `cause`: its own error, which differs from browser to browser.
export class StorageClosed extends Error {
  constructor(cause: unknown) {
    super('The browser did not open its storage', { cause });
    this.name = 'StorageClosed';
  }
}
