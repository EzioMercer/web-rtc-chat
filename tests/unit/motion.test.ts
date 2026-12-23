import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every style sheet of the app, without its comments.
const sheets = globSync('src/**/*.css').filter(path => !path.includes('vendor')).map(path => (
  { path, css: readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));

const OFF = /\[data-motion='off'\]/;

// Settings can turn animations off or on whatever the device asks, so the styles go by the page's data-motion only.
describe('animations', () => {
  it('found the style sheets', () => {
    expect(sheets.length).toBeGreaterThan(50);
  });

  it('never go by the device alone', () => {
    expect(sheets.filter(({ css }) => css.includes('prefers-reduced-motion')).map(({ path }) => path)).toEqual([]);
  });

  it('take the time of --motion-fast or --motion-slow, or say what they are when off', () => {
    const own = sheets.filter(({ css }) => (css.match(/(?:transition|animation)(?:-duration)?:[^;]+;/g) ?? [])
      .some(rule => /\d(?:ms|s)\b/.test(rule)));

    expect(own.length).toBeGreaterThan(3);
    expect(own.filter(({ css }) => !OFF.test(css)).map(({ path }) => path)).toEqual([]);
  });

  it('all stop, or stay for a reason, when off', () => {
    const moving = sheets.filter(({ css }) => css.includes('@keyframes'));

    expect(moving.filter(({ css }) => !OFF.test(css)).map(({ path }) => path)).toEqual([]);
  });
});
