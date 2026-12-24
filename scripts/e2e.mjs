// Runs the browser tests (scripts/e2e-*.mjs), several of their parts at once, against a build of the app made for them
// (scripts/lib/buildApp.mjs), and ends with a table: each script's checks and seconds. A part that failed is run once
// more, alone, when the others are done: what passes only then is listed, as it depends on how busy the machine is.
//   npm run e2e                        all of them
//   npm run e2e -- chat pin            those with these words in their names
//   npm run e2e -- --changed           those that check what changed since origin/master (scripts/lib/covers.mjs);
//                                      --changed=HEAD~2: since then
//   --jobs=2         how many parts at once (E2E_JOBS; one less than the processor's cores)
//   --internet=no    without those that need the real internet; --internet=only: just those
//   --shard=2/8      the second of 8 equal shares of the work, for 8 machines
//   --shots=folder   screenshots, in a folder for each script
//   --list           only says what would run
//   --serve          only builds and serves the app at port 5173 (or PORT), to run scripts by hand:
//                    PORT=5173 node scripts/e2e-pin.mjs
// ONLY='drawn iphone' picks parts by their names, in every script. VERBOSE=1 prints every check and note.
import { execFileSync, spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildApp } from './lib/buildApp.mjs';
import { coversOf, wrongIn } from './lib/covers.mjs';
import { serveApp } from './lib/serveApp.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const TIMES = join(ROOT, 'scripts/lib/times.json');

// These load the real map or go through the public relays, so what they say also depends on those.
const INTERNET = ['map', 'place-search', 'real-relays'];

// A part still running after this long is stopped, and has failed.
const PART_MS = 10 * 60_000;

// How long a part takes that isn't in times.json yet.
const NEW_PART_S = 15;

const { values: options, positionals: words } = parseArgs({
  allowPositionals: true,
  options: {
    'changed': { type: 'string' },
    'internet': { type: 'string', default: 'yes' },
    'jobs': { type: 'string', default: process.env.E2E_JOBS ?? String(Math.max(1, availableParallelism() - 1)) },
    'list': { type: 'boolean' },
    'save-times': { type: 'boolean' },
    'serve': { type: 'boolean' },
    'shard': { type: 'string' },
    'shots': { type: 'string' },
  },
  // `--changed` alone, without a commit.
  args: process.argv.slice(2).map(arg => (arg === '--changed' ? '--changed=origin/master' : arg)),
});

process.chdir(ROOT);

const all = readdirSync('scripts').map(file => file.match(/^e2e-(.+)\.mjs$/)?.[1]).filter(Boolean).sort();
const times = JSON.parse(readFileSync(TIMES, 'utf8'));

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);

// What differs from a commit, also what isn't committed or not even added yet.
const changedSince = commit => [
  ...git('diff', '--name-only', '--no-renames', execFileSync('git', ['merge-base', commit, 'HEAD']).toString().trim()),
  ...git('ls-files', '--others', '--exclude-standard'),
];

const pickScripts = () => {
  const wrong = wrongIn(all);

  if (wrong.length) {
    throw new Error(`scripts/lib/covers.mjs: ${wrong.join(', ')}`);
  }

  const covering = options.changed ? coversOf(changedSince(options.changed), all) : all;

  return covering
    .filter(name => !words.length || words.some(word => name.includes(word)))
    .filter(name => options.internet === 'yes' || (options.internet === 'only') === INTERNET.includes(name));
};

const start = (name, env) => spawn(process.execPath, [
  `scripts/e2e-${name}.mjs`,
  ...(options.shots ? [join(resolve(options.shots), name)] : []),
], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });

// Everything it prints, and how it ended.
const output = (child) => {
  let text = '';

  child.stdout.on('data', (data) => {
    text += data;
  });
  child.stderr.on('data', (data) => {
    text += data;
  });

  return new Promise(done => child.on('close', code => done({ text: text.trim(), code })));
};

const partsOf = async (name) => {
  if (!readFileSync(`scripts/e2e-${name}.mjs`, 'utf8').includes('runParts(')) {
    throw new Error(`e2e-${name}.mjs has to end with runParts (scripts/lib/runParts.mjs)`);
  }

  const { text, code } = await output(start(name, { LIST: '1' }));

  if (code) {
    throw new Error(`e2e-${name}.mjs can't say its parts:\n${text}`);
  }

  return JSON.parse(text).map(part => ({ name, part, seconds: times[name]?.[part] ?? NEW_PART_S }));
};

// The longest first, so none is left to run alone at the end; each machine's share gets the next one as it is the
// least loaded so far.
const pickParts = async (names) => {
  const parts = (await Promise.all(names.map(partsOf))).flat().sort((a, b) => b.seconds - a.seconds);

  if (!options.shard) {
    return parts;
  }

  const [index, count] = options.shard.split('/').map(Number);
  const shares = Array.from({ length: count }, () => ({ seconds: 0, parts: [] }));

  for (const part of parts) {
    const share = shares.reduce((least, other) => (other.seconds < least.seconds ? other : least));

    share.parts.push(part);
    share.seconds += part.seconds;
  }

  return shares[index - 1].parts;
};

const running = new Set();

const runPart = async ({ name, part }, port) => {
  const began = performance.now();
  const child = start(name, { PART: part, PORT: String(port) });
  const timer = setTimeout(() => child.kill('SIGKILL'), PART_MS);

  running.add(child);

  const { text, code } = await output(child);

  clearTimeout(timer);
  running.delete(child);

  // The last line: "All 12 passed" or "1 failed, 11 passed". Without it, the script crashed or was stopped.
  const [, failed = '0', passed] = text.match(/(?:All|(\d+) failed,) (\d+) passed$/) ?? [];

  return {
    name,
    part,
    ok: code === 0 && passed !== undefined,
    checks: Number(passed ?? 0) + Number(failed),
    seconds: (performance.now() - began) / 1000,
    text,
  };
};

const time = seconds => (seconds < 60
  ? `${Math.round(seconds)} s`
  : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`);

const show = ({ name, part, text }, what) => console.log(`\n--- ${name}: ${part}: ${what}\n${text}`);

const runAll = async (parts, port) => {
  const waiting = [...parts];
  const results = [];

  const lane = async () => {
    while (waiting.length) {
      const result = await runPart(waiting.shift(), port);

      results.push(result);

      if (!result.ok || process.env.VERBOSE) {
        show(result, result.ok ? 'passed' : 'failed, to be run again alone');
      }
    }
  };

  await Promise.all(Array.from({ length: Number(options.jobs) }, lane));

  for (const [i, first] of results.entries()) {
    if (!first.ok) {
      const second = await runPart(first, port);

      results[i] = { ...second, again: true };
      show(second, second.ok ? 'passed when run again alone' : 'failed again');
    }
  }

  return results;
};

const table = (results) => {
  const rows = [...new Set(results.map(({ name }) => name))].sort().map((name) => {
    const own = results.filter(result => result.name === name);

    const parts = list => list.map(({ part }) => part).join(', ');

    const failed = own.filter(({ ok }) => !ok);
    const again = own.filter(({ ok, again: twice }) => ok && twice);

    return [
      name,
      String(own.reduce((sum, { checks }) => sum + checks, 0)),
      String(Math.round(own.reduce((sum, { seconds }) => sum + seconds, 0))),
      [
        ...(failed.length ? [`FAILED: ${parts(failed)}`] : []),
        ...(again.length ? [`passed only when run again alone: ${parts(again)}`] : []),
      ].join('; '),
    ];
  });
  const lines = [['script', 'checks', 'seconds', ''], ...rows];
  const wide = [0, 1, 2].map(i => Math.max(...lines.map(line => line[i].length)));

  return lines
    .map(([name, checks, seconds, note]) => (
      `${name.padEnd(wide[0])}  ${checks.padStart(wide[1])}  ${seconds.padStart(wide[2])}  ${note}`.trimEnd()
    ))
    .join('\n');
};

// Kept for the next run's order and for sharing the work between machines: `--save-times` after a run on a quiet
// machine.
const saveTimes = (results) => {
  for (const { name, part, seconds } of results) {
    times[name] = { ...times[name], [part]: Math.round(seconds) };
  }

  const sorted = Object.fromEntries(Object.entries(times).sort(([a], [b]) => a.localeCompare(b)));

  writeFileSync(TIMES, `${JSON.stringify(sorted, null, 2)}\n`);
};

const main = async () => {
  if (options.serve) {
    const port = Number(process.env.PORT ?? 5173);

    await serveApp(await buildApp(), port);
    console.log(`The tests' build is at http://localhost:${port}/web-rtc-chat/`);

    return;
  }

  const parts = await pickParts(pickScripts());

  if (options.list || !parts.length) {
    const lines = parts.map(({ name, part, seconds }) => `${name}: ${part} (${seconds} s)`);

    console.log(lines.join('\n') || 'Nothing to run');
    process.exit();
  }

  const began = performance.now();
  const server = await serveApp(await buildApp(), 0);
  const built = performance.now();
  const results = await runAll(parts, server.address().port);
  const failed = results.filter(({ ok }) => !ok);
  const again = results.filter(({ ok, again: twice }) => ok && twice);

  console.log(`\n${table(results)}\n`);
  console.log([
    failed.length ? `${failed.length} of ${results.length} parts failed` : `All ${results.length} parts passed`,
    ...(again.length ? [`${again.length} only when run again alone`] : []),
    `${results.reduce((sum, { checks }) => sum + checks, 0)} checks`,
    `${time((performance.now() - built) / 1000)}, ${options.jobs} at once`,
    `after ${time((built - began) / 1000)} for the build`,
  ].join(', '));

  if (options['save-times'] && !failed.length) {
    saveTimes(results);
  }

  process.exit(failed.length ? 1 : 0);
};

// Stopping the run stops the tests it started.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    running.forEach(child => child.kill());
    process.exit(1);
  });
}

await main();
