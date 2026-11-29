// What an e2e script prints. By default only what went wrong, under the section it happened in, and a last line
// with the counts, so a run that passes says one line. VERBOSE=1 prints every check and note as it happens.
const VERBOSE = Boolean(process.env.VERBOSE);

const failures = [];
let passed = 0;
let section = '';
let sectionShown = true;

const print = message => console.log(`${new Date().toISOString().slice(11, 19)} ${message}`);

// Something went wrong: printed always, after the section it happened in (once).
const problem = (message) => {
  if (!sectionShown) {
    print(section);
    sectionShown = true;
  }

  print(message);
};

const fail = (what) => {
  failures.push(what);
  problem(`FAIL ${what}`);
};

export const report = {
  verbose: VERBOSE,
  failures,
  problem,
  // A failure outside a check: a crash, a step that couldn't run.
  fail,
  check: (ok, what) => {
    if (!ok) {
      fail(what);

      return;
    }

    passed += 1;

    if (VERBOSE) {
      print(`PASS ${what}`);
    }
  },
  // A heading, "--- Chromium with WebKit": shown before the first failure under it.
  section: (name) => {
    section = `--- ${name}`;
    sectionShown = VERBOSE;

    if (VERBOSE) {
      print(section);
    }
  },
  // What only helps when reading along: sizes, what was asked for, the connection log.
  note: (message) => {
    if (VERBOSE) {
      print(message);
    }
  },
  // The last line, and the exit code.
  finish: () => {
    print(failures.length ? `${failures.length} failed, ${passed} passed` : `All ${passed} passed`);
    process.exit(failures.length ? 1 : 0);
  },
};
