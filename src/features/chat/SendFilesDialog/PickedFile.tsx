import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Picture } from '../../../ui/Picture/Picture.tsx';
import { shortFileName } from '../shortFileName.ts';
import styles from './SendFilesDialog.module.css';

type Props = {
  file: File;
  onRemove: () => void;
};

// One chosen file: a picture shows itself, anything else its icon; then its name and size, and a way to leave it out.
export const PickedFile = ({ file, onRemove }: Props) => {
  const t = useT();
  const format = useFormat();
  const picture = file.type.startsWith('image/');

  return (
    <li className={styles.file}>
      {picture
        ? <Picture className={styles.thumb} source={file} type={file.type} />
        : <span className={styles.icon}><Icon name="file" size={22} /></span>}
      <span className={styles.about}>
        <span className={styles.name} title={file.name} dir="auto">{shortFileName(file.name)}</span>
        <span className={styles.size}>{format.bytes(file.size)}</span>
      </span>
      <IconButton icon="close" label={t('sendFiles.remove', { name: file.name })} onClick={onRemove} />
    </li>
  );
};
