import { ICON_PATHS, type IconName } from './paths.ts';
import styles from './Icon.module.css';

// Icons that say back, forward or which way something goes, and quotation marks: mirrored in a right-to-left language.
const DIRECTIONAL = new Set<IconName>(['back', 'chevronLeft', 'chevronRight', 'send', 'reply', 'forward', 'quote']);

type Props = {
  name: IconName;
  size?: number;
};

export const Icon = ({ name, size = 20 }: Props) => (
  <svg
    className={DIRECTIONAL.has(name) ? styles.flip : undefined}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={ICON_PATHS[name]} />
  </svg>
);
