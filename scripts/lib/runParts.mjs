import { report } from '../report.mjs';

// Runs a test's parts, { name: () => … }, one after another, and ends it with the counts. A part opens its own browsers
// and needs nothing from the others, so `npm run e2e` runs them side by side, each on its own (PART). One that crashes
// fails, and the rest still run.
// ONLY picks some by the words in their names: ONLY=drawn, ONLY='pair webkit'; commas for more, ONLY=firefox,iphone.
export const runParts = async (parts) => {
  const { LIST, ONLY, PART } = process.env;
  const picked = ONLY && ONLY.split(',').map(words => words.trim().split(/\s+/));

  const isPicked = name => !picked || picked.some(words => words.every(word => name.split(' ').includes(word)));

  const names = Object.keys(parts).filter(name => (PART ? name === PART : isPicked(name)));

  // For `npm run e2e`: only which parts there are.
  if (LIST) {
    process.stdout.write(JSON.stringify(names), () => process.exit());

    return;
  }

  if (!names.length) {
    report.fail(`no part named ${PART ?? ONLY}: ${Object.keys(parts).join(', ')}`);
  }

  for (const name of names) {
    try {
      await parts[name]();
    } catch (err) {
      report.fail(`${name} crashed: ${err.stack ?? err}`);
    }
  }

  report.finish();
};
