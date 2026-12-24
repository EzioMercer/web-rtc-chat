import { execFile } from 'node:child_process';

// Builds the app as it is put on the web into `dir`, for the tests that need exactly that (its worker, TURN); the
// others share scripts/lib/buildApp.mjs. `env`: more variables for the build.
export const realBuild = (dir, env = {}) => new Promise((resolve, reject) => {
  execFile('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir'], {
    env: { ...process.env, ...env },
  }, err => (err ? reject(err) : resolve()));
});
