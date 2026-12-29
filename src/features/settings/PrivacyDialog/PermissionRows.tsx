import { useState } from 'react';
import type { Permission } from '../../../core/privacy/types.ts';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { PermissionDialog } from './PermissionDialog.tsx';
import { PermissionRow } from './PermissionRow.tsx';

type Props = {
  title: string;
  permissions: Permission[];
  // What is true of all of them, under the rows.
  note?: string;
};

// A group of what our contacts may see or do: a row for each says who may, and opens a small window to choose.
export const PermissionRows = ({ title, permissions, note }: Props) => {
  const [open, setOpen] = useState<Permission | null>(null);

  return (
    <section className={note ? settingsStyles.section : `${settingsStyles.section} ${settingsStyles.endsInRow}`}>
      <h3>{title}</h3>
      <div>
        {permissions.map(permission => (
          <PermissionRow key={permission} permission={permission} onOpen={() => setOpen(permission)} />
        ))}
      </div>
      {note && <p>{note}</p>}
      {open !== null && <PermissionDialog permission={open} onClose={() => setOpen(null)} />}
    </section>
  );
};
