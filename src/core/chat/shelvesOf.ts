import type { StoredMessage } from '../history/types.ts';
import { findLinks } from './findLinks.ts';
import { Shelf } from './Shelf.ts';
import { MessageAuthor, MessageKind } from './types.ts';

const linksIn = (text: string | undefined): Shelf[] => (text && findLinks(text).length ? [Shelf.Links] : []);

// The lists a message belongs on (see Shelf), whatever its state (a file still coming, or failed, is on its list
// too: what is shown of it is the page's choice): a file with a link in its caption is on two. The app's own notes,
// locations and deleted messages are on none.
export const shelvesOf = (message: StoredMessage): Shelf[] => {
  if (message.from === MessageAuthor.System) {
    return [];
  }

  switch (message.kind) {
    case MessageKind.Text:
      return linksIn(message.text);
    case MessageKind.File: {
      if (message.note) {
        return [Shelf.Voice];
      }

      const seen = message.mime.startsWith('image/') || message.mime.startsWith('video/');

      return [seen ? Shelf.Media : Shelf.Files, ...linksIn(message.caption)];
    }
    default:
      return [];
  }
};
