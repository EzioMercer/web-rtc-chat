// Words beside each other, as SQLite's word list is asked for them (FTS5's MATCH). `begun`: of the last one the
// beginning is enough. The words are only letters, digits and emojis, so nothing in them means anything else there.
export const phraseOf = (words: string[], begun: boolean): string => `"${words.join(' ')}"${begun ? ' *' : ''}`;
