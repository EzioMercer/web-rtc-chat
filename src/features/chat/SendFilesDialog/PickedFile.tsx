import type { PlainKey } from '../../../core/i18n/types.ts';
import { canBeSmaller } from '../../../core/media/smaller/canBeSmaller.ts';
import { isVideo } from '../../../core/media/smaller/isVideo.ts';
import { Outlook } from '../../../core/media/smaller/Outlook.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Picture } from '../../../ui/Picture/Picture.tsx';
import { shortFileName } from '../shortFileName.ts';
import styles from './SendFilesDialog.module.css';
import { useSmaller } from './useSmaller.ts';

type Props = {
  file: File;
  // Photos and videos go in a lower resolution.
  smaller: boolean;
  onRemove: () => void;
};

// How big it goes, by what becomes of it.
const SIZES: Record<Outlook, PlainKey> = {
  [Outlook.Made]: 'sendFiles.madeSmaller',
  [Outlook.Later]: 'sendFiles.laterSmaller',
  [Outlook.AsItIs]: 'sendFiles.asItIs',
  [Outlook.NotHere]: 'sendFiles.notHere',
};

// One chosen file: a picture shows itself, anything else its icon; then its name, how big it goes (one that goes
// smaller also says how big it is now), and a way to leave it out.
export const PickedFile = ({ file, smaller, onRemove }: Props) => {
  const t = useT();
  const format = useFormat();
  const picture = file.type.startsWith('image/');
  const changes = smaller && canBeSmaller(file);
  const preview = useSmaller(file, changes);
  const before = { bytes: file.size };

  const size = () => {
    if (preview && changes) {
      return t(SIZES[preview.outlook], { size: { bytes: preview.bytes }, before });
    }

    // A video is only looked at now.
    return changes && !isVideo(file) ? t('sendFiles.makingSmaller', { size: before }) : format.bytes(file.size);
  };

  return (
    <li className={styles.file}>
      {picture
        ? <Picture className={styles.thumb} source={file} type={file.type} />
        : <span className={styles.icon}><Icon name="file" size={22} /></span>}
      <span className={styles.about}>
        <span className={styles.name} title={file.name} dir="auto">{shortFileName(file.name)}</span>
        <span className={styles.size}>{size()}</span>
      </span>
      <IconButton icon="close" label={t('sendFiles.remove', { name: file.name })} onClick={onRemove} />
    </li>
  );
};
