import { findLinks } from './findLinks.ts';
import { Shelf } from './Shelf.ts';
import { type Message, MessageAuthor, MessageKind } from './types.ts';

// Which list a message belongs on (see Shelf), whatever its state (a file still coming, or failed, is on its list
// too: what is shown of it is the page's choice). The app's own notes, locations and deleted messages are on none.
export const shelfOf = (message: Message): Shelf | undefined => {
  if (message.from === MessageAuthor.System) {
    return undefined;
  }

  switch (message.kind) {
    case MessageKind.Text:
      return findLinks(message.text).length ? Shelf.Links : undefined;
    case MessageKind.File:
      if (message.note) {
        return Shelf.Voice;
      }

      return message.mime.startsWith('image/') || message.mime.startsWith('video/') ? Shelf.Media : Shelf.Files;
    default:
      return undefined;
  }
};
