# core/search

Finding messages by the words in them: each word typed has to be in the message as the beginning of one, in any order.
Case and accents don't count (`plainText`). Scripts without spaces (Chinese, Japanese, Thai, …) have each character as a
word of its own, so any part of a text is found there.

- `wordsIn` cuts a text into words with where each stands; `searchedText` is what of a message is searched (a text, a
  file's caption and name; never the app's notes or the made-up name of a voice message); `askedPieces` what was typed,
  a piece between spaces, each with its words and the accents typed (`marksOf`).
- What is said in a voice or video message, once written out (core/speech), is searched too, as a text of its own:
  `searchedIn` puts it after the message's own words, `SearchScope` says which of the two (All, Text, Voice), `Found.time`
  when the first word found is said.
- **Saved chats:** SQLite's own list of words (FTS5's `words`, in `core/storage/sqliteWorker`), inside the encrypted
  database: every word in alphabetical order with the rows it is in, no copy of the texts (`content=''`). It has two
  columns: what is written (`savedWords` of a message's row) and what is said (`saidWords` of its content's). Triggers
  on the messages, their files' rows and the texts keep it in step in the same write, so nothing that writes any of them
  has to think of it. A word is taken out by naming the old text again, so both must always give the same for the same
  row: raise `SQLITE_SCHEMA` when they change. `searchMatch` writes the question for all that is found.
- **By time:** the word list knows nothing of a message but its number (`num`), so that is made from its time (ms × 1000
  and a counter for those of the same moment: `putMessage`): what is found comes newest first without a look at the
  messages, however they were saved. A message whose time changes (sent again, a settled time) gets another. A restore
  saves all its chats together by time (`messagesByTime`), as they lie there.
- **Order:** one chat goes by time (its arrows go through it). All chats go by points, each a mistake (`pointsOf`,
  numbers in `config.ts`): the steps from each piece to the next (words between them, more when it goes back) and the
  pieces themselves (only begun, without the accents typed), both on average, so two words and five are measured alike.
  They are made anew for each search, never saved. `groupOf` puts them in five groups, each newest first, so one word
  more or less doesn't put years between messages.
- `nearestSaved` reads as few messages as it can for that: the word list is asked for the narrowest first (all of it as
  one phrase, then whether only few have all of it, then near each other, then anywhere), and it stops when nothing
  older could be better. Whatever changes
  the points must keep each question having all of its groups: `tests/devices/words` compares it with reading all.
  It reads in pieces, and the worker lets whatever else it is asked for go first between them (`searchAll`), so a long
  search holds up no saving; an aborted one stops there. Its question stays open meanwhile (`readOn`): asking again
  builds the lists of all words that begin so.
- **Not saved** (temporary identities, the manual connection): the loaded messages are looked through (`nearestOf`).
- `Found` is what a row of the results shows: `snippetOf` around the first match, `litIn` the places to light up:
  only what was typed of a word (`begunIn`: whole letters, so "e" lights "É" and half a Korean syllable all of it).

Not in backups: a restore writes the messages, and the triggers their words.
