// How a time source's answer says the time (see TIME_SOURCES).
export enum TimeReading {
  // Cloudflare's trace: a line "ts=1796854588.123" (seconds since 1970, UTC).
  Trace,
  // The answer's Date header, in whole seconds.
  DateHeader,
  // timeapi.io: the UTC date and time in parts, to the millisecond.
  TimeApi,
}
