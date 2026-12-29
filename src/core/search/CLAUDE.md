# core/search

Finding messages by the words in them: each word typed has to be in the message as the beginning of one, in any order.
Case and accents don't count (`plainText`). Scripts without spaces (Chinese, Japanese, Thai, …) have each character as a
word of its own, so any part of a text is found there.

- `wordsIn` cuts a text into words with where each stands; `searchedText` is what of a message is searched (a text, a
  file's caption and name; never the app's notes or the made-up name of a voice message); `askedWords` what was typed.
- **Saved chats:** SQLite's own list of words (FTS5's `words`, in `core/storage/sqliteWorker`), inside the encrypted
  database: every word in alphabetical order with the rows it is in, no copy of the texts (`content=''`). Triggers on the
  messages keep it in step in the same write, with the words `savedWords` takes from a row, so nothing that writes
  messages has to think of it. A word is taken out by naming the old text again, so `savedWords` must always give the
  same for the same row: raise `SQLITE_SCHEMA` when it changes. `searchMatch` writes the question.
- **By time:** the word list knows nothing of a message but its number (`num`), so that is made from its time (ms × 1000
  and a counter for those of the same moment: `putMessage`): what is found comes newest first without a look at the
  messages, however they were saved. A message whose time changes (sent again, a settled time) gets another. A restore
  saves all its chats together by time (`messagesByTime`), as they lie there.
- **Not saved** (temporary identities, the manual connection): the loaded messages are looked through (`foundIn`).
- `Found` is what a row of the results shows: `snippetOf` around the first match, `litIn` the places to light up:
  only what was typed of a word (`begunIn`: whole letters, so "e" lights "É" and half a Korean syllable all of it).

Not in backups: a restore writes the messages, and the triggers their words.
