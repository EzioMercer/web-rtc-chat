import type { ReactNode } from 'react';
import { cx } from '../../utils/cx.ts';
import { rem } from '../../utils/rem.ts';
import { Icon } from '../Icon/Icon.tsx';
import type { IconName } from '../Icon/paths.ts';
import styles from './Avatar.module.css';

type Props = {
  // A data URL (see core/profile); without one, the name's first letter, or a person icon.
  picture?: string | null;
  name?: string;
  // The icon without a picture or name, instead of a person: what isn't one (Notes).
  icon?: IconName;
  // In pixels at the usual text size: it grows with the text.
  size: number;
  // Background colour and the like, from the place it is shown in.
  className?: string;
  // Drawn over the edge, e.g. a status dot.
  children?: ReactNode;
};

// A round picture of a person. Nothing for screen readers: the name always stands next to it.
export const Avatar = ({ picture, name, icon = 'user', size, className, children }: Props) => {
  const letter = name?.trim().charAt(0).toUpperCase();

  return (
    <span
      className={cx(styles.avatar, className)}
      style={{ width: rem(size), height: rem(size), fontSize: rem(size * 0.4) }}
    >
      {picture && <img className={styles.picture} src={picture} alt="" draggable={false} />}
      {!picture && (letter
        ? <span className={styles.letter} data-letter={letter} aria-hidden="true" />
        : <Icon name={icon} size={Math.round(size / 2)} />)}
      {children}
    </span>
  );
};
