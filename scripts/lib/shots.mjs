import { mkdirSync } from 'node:fs';

// Where the script keeps its screenshots, if it was asked for them (npm run e2e -- --shots=folder).
export const SHOTS = process.argv[2] ?? null;

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}
