// What went wrong, as far as it changes what to do about it.
export enum FailureKind {
  // The browser didn't open its storage: blocked for the site, broken, or full.
  Storage,
  // A file of the app couldn't be downloaded: no internet, or a newer version replaced it on the site.
  MissingFile,
  // The start takes long: a slow network, or a storage that doesn't answer.
  Slow,
  // Anything else: a mistake in the app.
  Other,
}

export type Failure = {
  kind: FailureKind;
  // For a bug report: see failureReport.
  report: string;
};
