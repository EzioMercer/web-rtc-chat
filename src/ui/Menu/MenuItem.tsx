import type { ReactNode } from 'react';
import { cx } from '../../utils/cx.ts';
import { Icon } from '../Icon/Icon.tsx';
import type { IconName } from '../Icon/paths.ts';
import styles from './Menu.module.css';

type Props = {
  children: ReactNode;
  icon?: IconName;
  // Deletes or cuts off: in red.
  danger?: boolean;
  disabled?: boolean;
  onPick: () => void;
};

// One line of a Menu, which moves the focus between them: Tab doesn't stop at them.
export const MenuItem = ({ children, icon, danger, disabled, onPick }: Props) => (
  <button
    className={cx(styles.item, danger && styles.danger)}
    type="button"
    role="menuitem"
    tabIndex={-1}
    disabled={disabled}
    onClick={onPick}
  >
    {icon && <span className={styles.icon}><Icon name={icon} size={18} /></span>}
    {children}
  </button>
);
