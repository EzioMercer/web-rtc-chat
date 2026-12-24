# core/format

how times, dates, numbers, sizes, distances and durations are written (makeFormat -> Format, through useFormat or t's
values; keepIntl: Intl's formatters are slow to make, so each is made when first needed and kept as long as its Format):
the Formats setting, stampWithZone (one fixed form with the difference to UTC, for copied messages), patterns
(readPattern, checkPattern, formatPattern, withoutYear), formatLocale (the device's region when it speaks the app's
language), firstWeekday (Intl's week info, Monday where an older Firefox lacks it; Formats can choose another), Intl's
words through intlFallback where the browser lacks them
