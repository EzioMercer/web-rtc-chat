import { findLinks } from '../../../core/chat/findLinks.ts';
import { linkAddress } from '../../../core/chat/linkAddress.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import type { FileMessage, TextMessage } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './ContactShelf.module.css';
import { ShelfLine } from './ShelfLine.tsx';
import type { LineProps } from './types.ts';

type Props = LineProps & {
  message: TextMessage | FileMessage;
};

// The links in a message (a text, or a file's caption), each once: the site's name, then the link as it was written.
// Nothing is asked of a site until its link is tapped, and then it isn't told where from.
export const LinkLine = ({ message, ...line }: Props) => (
  <ShelfLine {...line} message={message}>
    {[...new Set(findLinks(textOf(message) ?? ''))].map((link) => {
      const address = linkAddress(link);

      if (!address) {
        return <span key={link} className={styles.link} dir="ltr">{link}</span>;
      }

      return (
        <a key={link} className={styles.open} href={address.href} target="_blank" rel="noreferrer noopener">
          <Icon name="link" size={22} />
          <span className={styles.address} dir="ltr">
            <span className={styles.name}>{address.site}</span>
            <span className={styles.link}>{address.text}</span>
          </span>
        </a>
      );
    })}
  </ShelfLine>
);
