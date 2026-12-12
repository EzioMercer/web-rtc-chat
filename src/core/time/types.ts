// One source's answer: the world's time it gave, carried to the moment the answer came (`tick`, on the stopwatch:
// performance.now()), and how long the round trip took.
export type TimeAnswer = { world: number; tick: number; trip: number };

// A message's time stamped while the world's time wasn't known: `at` is the device clock's (with the last known
// difference to the world's) until it is (see settledTimes). `page` and `tick` say when it was stamped on this page
// load's stopwatch, which gives its exact time once the world's is known, if the page stayed open; `low` is the
// world's time last known then, which it can't be before. `at`: the time stamped, when the message's own was moved
// up to the one above it (see pushMessage).
export type Unsure = { page: string; tick: number; low?: number; at?: number };

// A time to put on something that happens now (see stamp).
export type Stamp = { at: number; unsure?: Unsure };
