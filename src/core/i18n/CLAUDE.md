# core/i18n

the app's languages: translate (placeholders, plural forms by Intl.PluralRules, numbers), AppError (an error meant for
the user, carrying a text key), languageFiles (src/locales/*.json, each downloaded only when chosen), loadLanguage,
pickLanguage (the device's: navigator.languages, same language and script), read/saveLanguage and read/saveLanguages
(the chosen one and those downloaded: saved unencrypted, needed before unlock), languageName (own names built in:
ownNames.ts), textDirection, intlFallback (the one check of which Intl parts this browser lacks for a language: dates,
numbers, language and country names; those come from the language file's "@intl" words then)
