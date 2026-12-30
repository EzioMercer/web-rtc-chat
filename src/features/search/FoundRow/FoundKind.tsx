import { NoteType } from '../../../core/chat/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import type { Found } from '../../../core/search/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import type { IconName } from '../../../ui/Icon/paths.ts';
import styles from './FoundRow.module.css';

type Props = {
  found: Found;
};

const kindOf = ({ mime = '', note }: Found): { icon: IconName; key: PlainKey } => {
  if (note !== undefined) {
    return note === NoteType.Voice ? { icon: 'mic', key: 'quote.voice' } : { icon: 'video', key: 'quote.video' };
  }

  if (mime.startsWith('image/')) {
    return { icon: 'camera', key: 'quote.photo' };
  }

  return mime.startsWith('video/') ? { icon: 'video', key: 'quote.videoFile' } : { icon: 'file', key: 'search.file' };
};

// Before the words found: what kind of message they are in, unless it is a text, and when they are said if they are.
export const FoundKind = ({ found }: Props) => {
  const t = useT();
  const format = useFormat();

  if (found.mime === undefined) {
    return null;
  }

  const { icon, key } = kindOf(found);

  return (
    <span className={styles.kind}>
      <Icon name={icon} size={14} />
      <Hidden>{t(key)}</Hidden>
      {found.time !== undefined && <bdi dir="ltr">{format.duration(found.time)}</bdi>}
    </span>
  );
};
