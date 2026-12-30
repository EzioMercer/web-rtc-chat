import { rem } from '../../utils/rem.ts';

type Props = {
  // Plays now: the two lines that stop it.
  playing: boolean;
  // In pixels at the usual text size.
  size?: number;
};

// What a play button shows: a filled triangle, or two bars while it plays. The same in every language, as on any
// player.
export const PlayMark = ({ playing, size = 18 }: Props) => (
  <svg width={rem(size)} height={rem(size)} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l14 8-14 8z'} />
  </svg>
);
