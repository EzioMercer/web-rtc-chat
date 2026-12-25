import type { Ref } from 'react';
import { cx } from '../../utils/cx.ts';
import { Icon } from '../Icon/Icon.tsx';
import type { IconName } from '../Icon/paths.ts';
import styles from './IconButton.module.css';
import { IconButtonVariant } from './IconButtonVariant.ts';

type Props = {
  icon: IconName;
  // What it does, for screen readers and the mouse's tooltip: "Turn camera off".
  label: string;
  // A short word shown under the circle ("Camera"), where an icon alone isn't clear enough. The whole of it is the
  // button; the circle's look still says whether it is on.
  caption?: string;
  variant?: IconButtonVariant;
  disabled?: boolean;
  // For one that opens a menu: whether it is open.
  expanded?: boolean;
  // The id of the text that says which of many alike it is (one on each line of a list), read after its name.
  describedBy?: string;
  ref?: Ref<HTMLButtonElement>;
  onClick: () => void;
};

export const IconButton = ({
  icon,
  label,
  caption,
  variant = IconButtonVariant.Plain,
  disabled,
  expanded,
  describedBy,
  ref,
  onClick,
}: Props) => {
  const menu = expanded === undefined ? undefined : { 'aria-haspopup': 'menu' as const, 'aria-expanded': expanded };

  if (caption === undefined) {
    return (
      <button
        ref={ref}
        className={cx(styles.button, styles.circle, styles[variant])}
        type="button"
        title={label}
        aria-label={label}
        aria-describedby={describedBy}
        {...menu}
        disabled={disabled}
        onClick={onClick}
      >
        <Icon name={icon} />
      </button>
    );
  }

  return (
    <button
      ref={ref}
      className={cx(styles.button, styles.captioned)}
      type="button"
      title={label}
      // Someone who speaks to their device says the word they see: it is the name, with what it does read after it,
      // unless the label has the word in it already.
      aria-label={label.toLowerCase().includes(caption.toLowerCase()) ? label : caption}
      aria-describedby={describedBy}
      {...menu}
      disabled={disabled}
      onClick={onClick}
    >
      <span className={cx(styles.circle, styles[variant])}><Icon name={icon} /></span>
      <span className={styles.caption} aria-hidden="true">{caption}</span>
    </button>
  );
};
