import { canBeSmaller } from '../../../core/media/smaller/canBeSmaller.ts';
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
  // Photos go in a lower resolution.
  smaller: boolean;
  onRemove: () => void;
};

// One chosen file: a picture shows itself, anything else its icon; then its name, how big it goes (a photo made smaller
// says what it was), and a way to leave it out.
export const PickedFile = ({ file, smaller, onRemove }: Props) => {
  const t = useT();
  const format = useFormat();
  const picture = file.type.startsWith('image/');
  const changes = smaller && canBeSmaller(file);
  const made = useSmaller(file, changes);

  const size = () => {
    if (!changes) {
      return format.bytes(file.size);
    }

    if (made === undefined) {
      return t('sendFiles.makingSmaller', { size: { bytes: file.size } });
    }

    return made
      ? t('sendFiles.madeSmaller', { size: { bytes: made.file.size }, before: { bytes: file.size } })
      : t('sendFiles.asItIs', { size: { bytes: file.size } });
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
