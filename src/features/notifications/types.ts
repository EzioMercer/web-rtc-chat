// A message that is worth telling about: its chat's key and its id. Its words are read when they are shown, so an edit
// or a deletion is never told as it was.
export type NewsItem = {
  chat: string;
  id: string;
};

// What a notification says, the same in our banner and in the system's own.
export type NewsWords = {
  title: string;
  // A second line, if any.
  body: string;
  // The one chat it is about; empty when there are several.
  chat: string;
  // How many messages; 0: nothing to tell any more.
  count: number;
};
