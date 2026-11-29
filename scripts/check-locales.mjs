// Checks the language files against English (src/locales/en.json), so a language never lacks a text or shows a
// broken one: the same keys; a plain text where English has one; for a text with a number, exactly the plural
// forms its language has (Intl.PluralRules); the same {placeholders} (a plural form may leave out {count}: "one
// file" needn't say "1"); nothing empty; the file named by a valid language code. Part of `npm run build`.
// Run: node scripts/check-locales.mjs [folder]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2] ?? 'src/locales';
// Not a text: the Intl words some browser lacks, written by scripts/make-intl-words.mjs.
const INTL_WORDS = '@intl';
const PLACEHOLDER = /\{(\w+)\}/g;

const placeholders = text => new Set([...text.matchAll(PLACEHOLDER)].map(match => match[1]));

const isPlural = value => typeof value === 'object' && value !== null && !Array.isArray(value);

const read = (file) => {
  const value = JSON.parse(readFileSync(join(folder, file), 'utf8'));

  if (!isPlural(value)) {
    throw new Error('not a JSON object');
  }

  return value;
};

// Every placeholder English uses in a text (all its forms together).
const englishPlaceholders = (value) => {
  const texts = isPlural(value) ? Object.values(value) : [value];

  return new Set(texts.flatMap(text => [...placeholders(text)]));
};

const checkText = (text, expected, where, problems, mayDropCount) => {
  if (typeof text !== 'string' || text.trim() === '') {
    problems.push(`${where}: empty or not text`);

    return;
  }

  const found = placeholders(text);

  for (const name of found) {
    if (!expected.has(name)) {
      problems.push(`${where}: unknown placeholder {${name}}`);
    }
  }

  for (const name of expected) {
    if (!found.has(name) && !(mayDropCount && name === 'count')) {
      problems.push(`${where}: missing placeholder {${name}}`);
    }
  }
};

const checkFile = (file, english) => {
  const code = file.slice(0, -'.json'.length);
  const problems = [];
  let texts;

  try {
    if (new Intl.Locale(code).toString() !== code) {
      problems.push(`file name: write the code as ${new Intl.Locale(code).toString()}`);
    }
  } catch {
    return [`file name: ${code} is not a language code`];
  }

  try {
    texts = read(file);
  } catch (error) {
    return [`not readable: ${error.message}`];
  }

  const forms = new Intl.PluralRules(code).resolvedOptions().pluralCategories;

  for (const key of Object.keys(english)) {
    if (!(key in texts)) {
      problems.push(`${key}: missing`);
    }
  }

  for (const [key, value] of Object.entries(texts)) {
    if (key === INTL_WORDS) {
      continue;
    }

    if (!(key in english)) {
      problems.push(`${key}: not in en.json`);
      continue;
    }

    const expected = englishPlaceholders(english[key]);

    if (!isPlural(english[key])) {
      checkText(value, expected, key, problems, false);
      continue;
    }

    if (!isPlural(value)) {
      problems.push(`${key}: needs plural forms (${forms.join(', ')})`);
      continue;
    }

    for (const form of forms) {
      if (!(form in value)) {
        problems.push(`${key}: missing plural form "${form}"`);
      }
    }

    for (const [form, text] of Object.entries(value)) {
      if (!forms.includes(form)) {
        problems.push(`${key}: "${form}" is not a plural form of ${code} (${forms.join(', ')})`);
      } else {
        checkText(text, expected, `${key} (${form})`, problems, form !== 'other');
      }
    }
  }

  return problems;
};

const files = readdirSync(folder).filter(file => file.endsWith('.json')).sort();
const english = read('en.json');
let failed = false;

for (const file of files) {
  const problems = checkFile(file, english);

  if (problems.length) {
    failed = true;
    console.error(`${join(folder, file)}:\n${problems.map(problem => `  ${problem}`).join('\n')}`);
  }
}

if (failed) {
  process.exit(1);
}

console.log(`Language files OK: ${files.map(file => file.slice(0, -'.json'.length)).join(', ')}`);
