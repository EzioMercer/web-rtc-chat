import { TimeReading } from './TimeReading.ts';

// One service that tells the world's time (see checkTime): where to ask, and how its answer says the time.
export type TimeSource = { url: string; reading: TimeReading; head?: boolean };

// A small file that stays on jsDelivr: only its answer's Date header is read.
const JSDELIVR_FILE = 'npm/jquery@3.7.1/package.json';

// Where the world's time comes from: big services that nobody using or hosting the app controls, from different
// companies, so a host can't fool the app and one blocked or broken service doesn't matter. Each lets a web page read
// the time: Cloudflare in its trace (ms), timeapi.io in its answer, and jsDelivr's three networks (Fastly, G-Core and
// Cloudflare) in a Date header they let pages read.
export const TIME_SOURCES: TimeSource[] = [
  { url: 'https://cloudflare.com/cdn-cgi/trace', reading: TimeReading.Trace },
  { url: `https://fastly.jsdelivr.net/${JSDELIVR_FILE}`, reading: TimeReading.DateHeader, head: true },
  { url: `https://gcore.jsdelivr.net/${JSDELIVR_FILE}`, reading: TimeReading.DateHeader, head: true },
  { url: `https://cdn.jsdelivr.net/${JSDELIVR_FILE}`, reading: TimeReading.DateHeader, head: true },
  { url: 'https://timeapi.io/api/time/current/zone?timeZone=UTC', reading: TimeReading.TimeApi },
];

// How long a check waits for the sources' answers; those still out are dropped.
export const CHECK_WAIT_MS = 3_000;
// An answer whose round trip took longer is used only when no faster one came: its time can be off by half of it.
export const SLOW_ANSWER_MS = 2_000;
// An answer this far from the others' middle is wrong (a stale copy, a broken service) and is left out.
export const FAR_ANSWER_MS = 5_000;
// A time given in whole seconds (a Date header; Cloudflare's trace, which gives .000) was taken within the second
// after it: its middle is the likeliest.
export const WHOLE_SECOND_MIDDLE_MS = 500;

// The time is checked again this often while the app is open (the stopwatch drifts, and stops on some systems while
// the device sleeps).
export const RECHECK_MS = 6 * 60 * 60_000;
// After a check where no source answered, the next one waits this long, doubling up to RETRY_MOST_MS.
export const RETRY_FIRST_MS = 30_000;
export const RETRY_MOST_MS = 10 * 60_000;
// The device clock and the stopwatch are compared this often: when they part by more than JUMP_MS, the clock was
// changed or the device slept, and the time is checked again.
export const WATCH_EVERY_MS = 5_000;
export const JUMP_MS = 2_000;
// Coming back to the app after it was hidden this long checks the time again.
export const HIDDEN_RECHECK_MS = 60_000;
// The device clock is this far off the world's: a bar says so (see ClockNotice).
export const CLOCK_OFF_WARN_MS = 2 * 60_000;
