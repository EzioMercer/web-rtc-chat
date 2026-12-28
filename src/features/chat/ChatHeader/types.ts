import type { IconName } from '../../../ui/Icon/paths.ts';

// A button of a chat's header besides the calls. `on`: what it shows is open.
export type HeaderAction = {
  icon: IconName;
  label: string;
  on?: boolean;
  onPick: () => void;
};
