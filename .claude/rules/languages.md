---
paths:
  - "src/locales/**"
  - "src/core/i18n/**"
  - "src/core/format/**"
  - "src/features/language/**"
  - "scripts/check-locales.mjs"
  - "scripts/make-intl-words.mjs"
---

# Languages

- **Languages** (`core/i18n`, `src/locales`): every text is a key of `en.json` (words grouped by screen,
  `settings.echoGuard.title`), shown with `const t = useT()` and `t(key, values)`. Whole sentences only; a text with
  a number has the plural forms its language has (`{ "one": …, "other": … }`, picked by `count`); counts with units
  ("3 days ago", "1.5 MB") come from Intl instead. The language is `app.language` (the shown one, its file loaded)
  and `app.chosenLanguage` (null: the device's); `setLanguage` downloads the file if needed (the language shown stays
  meanwhile; a failure is `app.languageFailed`), then switches without a reload or losing anything on screen, and
  sets `<html lang dir>`. English is built in; the device's language is downloaded on the first visit, others when
  chosen (`app.languages`: those on this device, which the worker keeps through updates; `deleteLanguage`).
  Lint stops text written straight into JSX. Numbers, sizes (`{ bytes }`), times (`{ time }`), dates and durations
  are written by the device's Formats setting (`settings.formats`, `makeFormat`, `useFormat`; words always in the
  app's language, Gregorian dates): never `toLocale…` or Intl straight in a component. Text made outside components
  is a `TextRef` (key and values, which may
  be TextRefs too), turned into words where it is shown (`t(ref)`): errors (`AppError`, `errorMessage`), Redux state
  (`app.error`, `sessions.detail`, invites' and the manual connection's errors), the app's notes in a chat
  (`addNotice`, saved as `TextMessage.notice`) and backup results. Why a file failed is a saved enum (`FileError`,
  put into words by `fileErrorText`). The connection log stays in English: it is for bug reports. A sentence with a
  link or bold word inside goes through `ui/Rich`.
