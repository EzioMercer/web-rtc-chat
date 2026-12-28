import { type CSSProperties, useId, useRef, useState } from 'react';
import { Shelf } from '../../../core/chat/Shelf.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { useBoxSize } from '../../../hooks/useBoxSize.ts';
import { useT } from '../../../hooks/useT.ts';
import { PartBoundary } from '../../../ui/PartBoundary/PartBoundary.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { SegmentKind } from '../../../ui/SegmentedControl/SegmentKind.ts';
import { tabId } from '../../../ui/SegmentedControl/tabId.ts';
import { ContactShelf } from '../ContactShelf/ContactShelf.tsx';
import styles from './ContactDialog.module.css';

type Props = {
  // The contact, and what they are called here.
  id: string;
  name: string;
};

const TABS: { value: Shelf; key: PlainKey }[] = [
  { value: Shelf.Media, key: 'contactPage.media' },
  { value: Shelf.Files, key: 'contactPage.files' },
  { value: Shelf.Voice, key: 'contactPage.voice' },
  { value: Shelf.Links, key: 'contactPage.links' },
];

// What was sent in our chat with a contact, a tab for each list of it (see ContactShelf). The tabs stay at the top
// while the list scrolls. A part of its own as the window draws what is in it only once it is open, and their height is
// measured then.
export const ContactTabs = ({ id, name }: Props) => {
  const t = useT();
  const [tab, setTab] = useState(Shelf.Media);
  const panel = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const { h: height } = useBoxSize(tabs);

  return (
    <>
      <div ref={tabs} className={styles.tabs}>
        <SegmentedControl
          kind={SegmentKind.Tabs}
          label={t('chat.messages')}
          panel={panel}
          wide
          byText
          options={TABS.map(({ value, key }) => ({ value, label: t(key) }))}
          value={tab}
          onChange={setTab}
        />
      </div>
      <div
        id={panel}
        className={styles.panel}
        // A month's name in a list stays right under the tabs, which take several lines with big text.
        style={{ '--tabs': `${height}px` } as CSSProperties}
        role="tabpanel"
        aria-labelledby={tabId(panel, tab)}
        // A list may be empty, with nothing else to stop at that would say so.
        tabIndex={0}
      >
        <PartBoundary of={tab}>
          <ContactShelf key={tab} chat={id} name={name} shelf={tab} />
        </PartBoundary>
      </div>
    </>
  );
};
