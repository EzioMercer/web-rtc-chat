import { useRef } from 'react';
import { useRtl } from '../../hooks/useRtl.ts';
import { cx } from '../../utils/cx.ts';
import styles from './SegmentedControl.module.css';
import { SegmentKind } from './SegmentKind.ts';
import { tabId } from './tabId.ts';

type Option<T extends string | number> = {
  value: T;
  label: string;
};

type Props<T extends string | number> = {
  // Names the group for screen readers: its words, or the id of the text next to it that says them.
  label?: string;
  labelledBy?: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  // One was tapped (or Enter pressed on it), also the chosen one: the choice is made. Going over them with the arrow
  // keys isn't.
  onPress?: () => void;
  kind?: SegmentKind;
  // Fills the width, segments sharing it equally.
  wide?: boolean;
  // With `wide`: each segment as wide as its text needs, plus an equal share of the rest, so short ones stay on one
  // line and only a long one wraps.
  byText?: boolean;
  // Tabs: the id of the panel they change, which is named by its tab (see tabId).
  panel?: string;
};

// One choice out of a few, as joined buttons (like iOS). Arrow keys move between them, like radio buttons.
export const SegmentedControl = <T extends string | number>(
  { label, labelledBy, options, value, onChange, onPress, kind = SegmentKind.Radio, wide, byText, panel }: Props<T>,
) => {
  const rtl = useRtl();
  const groupRef = useRef<HTMLDivElement>(null);

  const move = (step: number) => {
    const index = options.findIndex(option => option.value === value);
    const next = (index + step + options.length) % options.length;

    onChange(options[next].value);
    groupRef.current?.querySelectorAll('button')[next]?.focus();
  };

  return (
    <div
      ref={groupRef}
      className={cx(styles.control, wide && styles.wide, byText && styles.byText)}
      role={kind === SegmentKind.Tabs ? 'tablist' : 'radiogroup'}
      aria-label={label}
      aria-labelledby={labelledBy}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
          e.preventDefault();
          move(1);
        } else if (e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
          e.preventDefault();
          move(-1);
        }
      }}
    >
      {options.map(option => (
        <button
          key={option.value}
          className={cx(styles.segment, option.value === value && styles.selected)}
          type="button"
          id={panel && tabId(panel, option.value)}
          aria-controls={panel && option.value === value ? panel : undefined}
          role={kind === SegmentKind.Tabs ? 'tab' : 'radio'}
          aria-checked={kind === SegmentKind.Radio ? option.value === value : undefined}
          aria-selected={kind === SegmentKind.Tabs ? option.value === value : undefined}
          // Only the chosen one is in the Tab order; arrows move inside the group.
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => {
            onChange(option.value);
            onPress?.();
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
};
