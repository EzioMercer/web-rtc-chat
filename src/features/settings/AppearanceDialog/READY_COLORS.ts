import { OWN_COLOR } from '../../../core/theme/config.ts';

// The colours to choose with one tap: the app's own first. White words can be read on each.
export const READY_COLORS = [
  { color: OWN_COLOR, name: 'appearance.color.blue' },
  { color: '#0e7490', name: 'appearance.color.teal' },
  { color: '#15803d', name: 'appearance.color.green' },
  { color: '#c2410c', name: 'appearance.color.orange' },
  { color: '#d81b60', name: 'appearance.color.pink' },
  { color: '#8e44c9', name: 'appearance.color.purple' },
] as const;
