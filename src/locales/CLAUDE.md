# locales

The app's text: en.json (built in, the keys' source) and one file per language, named by its code (ru.json, pt-BR.json),
checked against English at build (scripts/check-locales.mjs). glossary.md: the fixed word for each of the app's ideas in
each language. "@intl" in a file: CLDR's dates, numbers and names for browsers that lack them (Chrome for Azerbaijani),
written by scripts/make-intl-words.mjs (also src/core/i18n/ownNames.ts): run it after adding a language; never edit them
by hand. emoji/: each language's emoji words (see core/emoji), downloaded with the emoji grid, kept with the language.
