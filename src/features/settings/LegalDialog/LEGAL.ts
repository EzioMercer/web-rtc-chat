import type { PlainKey } from '../../../core/i18n/types.ts';

// The disclaimer, privacy notice and donation terms shown on the setup screen and in Settings, as text keys: the
// English text (src/locales/en.json) is the one that applies; the others are translations of it.
export type LegalSection = {
  title: PlainKey;
  paragraphs: PlainKey[];
  list?: PlainKey[];
  // Paragraphs after the list.
  after?: PlainKey[];
};

export const LEGAL: LegalSection[] = [
  {
    title: 'legal.disclaimer.title',
    paragraphs: [
      'legal.disclaimer.p1',
      'legal.disclaimer.p2',
      'legal.disclaimer.p3',
      'legal.disclaimer.p4',
      'legal.disclaimer.p5',
      'legal.disclaimer.p6',
    ],
  },
  {
    title: 'legal.privacy.title',
    paragraphs: [
      'legal.privacy.p1',
      'legal.privacy.p2',
      'legal.privacy.p3',
      'legal.privacy.files',
      'legal.privacy.read',
      'legal.privacy.video',
      'legal.privacy.notifications',
      'legal.privacy.p4',
      'legal.privacy.p5',
    ],
    list: [
      'legal.privacy.item1',
      'legal.privacy.item2',
      'legal.privacy.item3',
      'legal.privacy.item4',
      'legal.privacy.item5',
    ],
    after: [
      'legal.privacy.after1',
      'legal.privacy.after2',
      'legal.privacy.search',
      'legal.privacy.speech',
    ],
  },
  {
    title: 'legal.donations.title',
    paragraphs: [
      'legal.donations.p1',
    ],
  },
];
