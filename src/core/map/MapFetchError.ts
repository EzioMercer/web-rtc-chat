import type { MapStatus } from './MapStatus.ts';

// A map download that failed, and why: offline, or the service didn't answer.
export class MapFetchError extends Error {
  readonly why: MapStatus;

  constructor(why: MapStatus) {
    super('The map could not be downloaded');
    this.why = why;
  }
}
