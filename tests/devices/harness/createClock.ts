// Something with timers of its own (one page of a device): once it is gone, none of them runs.
export type Owner = { alive: boolean };

type Timer = { id: number; at: number; every: number | null; owner: Owner; run: () => void };

// Node's own, before anything replaces it: every promise that can go on has gone on when it answers.
const settle = () => new Promise<void>((resolve) => {
  setImmediate(resolve);
});

// The time of a test's world. Nothing waits for real: it jumps to the next timer once everything before it is done, so
// a minute takes no time and the same test always runs in the same order.
export const createClock = () => {
  let time = 0;
  let next = 1;
  const timers = new Map<number, Timer>();
  // What runs as soon as the running code is done (the database's work).
  let tasks: (() => void)[] = [];

  // Two that let time pass at once would each take the other's tasks.
  let passing = false;

  const alone = async <T>(pass: () => Promise<T>): Promise<T> => {
    if (passing) {
      throw new Error('Time is passing already: wait for one thing at a time');
    }

    passing = true;

    try {
      return await pass();
    } finally {
      passing = false;
    }
  };

  const settled = async () => {
    await settle();

    while (tasks.length) {
      const batch = tasks;

      tasks = [];

      for (const run of batch) {
        run();
        await settle();
      }
    }
  };

  const first = (): Timer | null => {
    let found: Timer | null = null;

    for (const timer of timers.values()) {
      if (!timer.owner.alive) {
        timers.delete(timer.id);
      } else if (!found || timer.at < found.at) {
        found = timer;
      }
    }

    return found;
  };

  // Runs the next timer due by `until`; false when there is none.
  const step = async (until: number) => {
    const timer = first();

    if (!timer || timer.at > until) {
      return false;
    }

    time = Math.max(time, timer.at);

    if (timer.every === null) {
      timers.delete(timer.id);
    } else {
      timer.at = time + Math.max(timer.every, 1);
    }

    timer.run();
    await settled();

    return true;
  };

  return {
    // Ms since the world began.
    now: () => time,
    start: (owner: Owner, run: () => void, delay = 0, repeat = false) => {
      const id = next;

      next += 1;
      timers.set(id, { id, at: time + Math.max(delay, 0), every: repeat ? delay : null, owner, run });

      return id;
    },
    stop: (id: number) => {
      timers.delete(id);
    },
    task: (run: () => void) => {
      tasks.push(run);
    },
    // Everything that waits for no time is done.
    finish: () => alone(settled),
    // Lets `ms` pass.
    pass: (ms: number) => alone(async () => {
      const until = time + ms;

      await settled();

      let more = true;

      while (more) {
        more = await step(until);
      }

      time = until;
    }),
    // Lets time pass until `done`, at most `ms`. Returns whether it came to be.
    until: (done: () => boolean, ms: number) => alone(async () => {
      const until = time + ms;

      await settled();

      while (!done()) {
        if (!await step(until)) {
          time = until;

          return done();
        }
      }

      return true;
    }),
  };
};

export type Clock = ReturnType<typeof createClock>;
