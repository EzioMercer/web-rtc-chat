import { useRef, useState } from 'react';
import type { IconName } from '../Icon/paths.ts';
import { IconButton } from '../IconButton/IconButton.tsx';
import { Menu } from './Menu.tsx';
import { MenuItem } from './MenuItem.tsx';

type Item = {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPick: () => void;
};

type Props = {
  icon: IconName;
  label: string;
  items: Item[];
  disabled?: boolean;
  // The menu opens towards the side the text starts (see Menu).
  end?: boolean;
};

// A round button that opens a small menu of what can be done.
export const MenuButton = ({ icon, label, items, disabled, end }: Props) => {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const close = () => setOpen(false);

  return (
    <>
      <IconButton
        ref={button}
        icon={icon}
        label={label}
        disabled={disabled}
        expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <Menu label={label} anchor={() => button.current} end={end} onClose={close}>
          {items.map(item => (
            <MenuItem
              key={item.label}
              icon={item.icon}
              disabled={item.disabled}
              onPick={() => {
                close();
                item.onPick();
              }}
            >
              {item.label}
            </MenuItem>
          ))}
        </Menu>
      )}
    </>
  );
};
