// A file of the app couldn't be downloaded when it was needed. `cause`: the browser's own error.
export class MissingFile extends Error {
  constructor(cause: unknown) {
    super('A file of the app could not be downloaded', { cause });
    this.name = 'MissingFile';
  }
}
