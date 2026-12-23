import { useRef, useState } from 'react';
import type { IconName } from '../../../ui/Icon/paths.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Menu } from '../../../ui/Menu/Menu.tsx';
import { MenuItem } from '../../../ui/Menu/MenuItem.tsx';
import { useT } from '../../../hooks/useT.ts';

type Item = {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPick: () => void;
};

type Props = {
  items: Item[];
  disabled?: boolean;
};

// The paper clip: a small menu of what can be sent besides text (files, a location, a live location).
export const AttachMenu = ({ items, disabled }: Props) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const close = () => setOpen(false);

  return (
    <>
      <IconButton
        ref={button}
        icon="paperclip"
        label={t('attach.label')}
        disabled={disabled}
        expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <Menu label={t('attach.label')} anchor={() => button.current} onClose={close}>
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
