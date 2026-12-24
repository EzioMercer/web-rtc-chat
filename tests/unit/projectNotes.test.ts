import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The notes for Claude: the main file is read at the start of every session, the others with the files they are about.
const MAIN_LIMIT = 14_000;
const OTHER_LIMIT = 11_000;

const notes = execFileSync('git', ['ls-files', '*CLAUDE.md', '.claude/rules'], { encoding: 'utf8' })
  .split('\n').filter(Boolean);

describe('the notes for Claude', () => {
  it.each(notes)('%s is short enough (else split it, see "These notes" in CLAUDE.md)', (path) => {
    expect(readFileSync(path).length).toBeLessThanOrEqual(path === 'CLAUDE.md' ? MAIN_LIMIT : OTHER_LIMIT);
  });

  it.each(notes.filter(path => path.startsWith('.claude/rules/')))('%s says which files it is about', (path) => {
    expect(readFileSync(path, 'utf8')).toMatch(/^---\npaths:\n( {2}- ".+"\n)+---\n/);
  });
});
