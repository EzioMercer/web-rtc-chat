import { useEffect, useEffectEvent, useRef, type CSSProperties } from 'react';
import { Motion } from '../../core/theme/types.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

type Props = {
  // Its address, or the file itself.
  source: string | Blob;
  type: string;
  className: string;
  style?: CSSProperties;
  // Its own size, once it is read (turned as it is shown).
  onSize?: (width: number, height: number) => void;
};

// The kinds that can move.
const MOVING = ['image/gif', 'image/webp', 'image/png', 'image/apng', 'image/avif'];

// The longer side of a first frame drawn here: sharp at the size a chat shows it.
const STILL_PX = 1280;

// A picture someone sent or is about to send. With animations off, one that could move shows its first frame only;
// opened, it plays.
export const Picture = ({ source, type, className, style, onSize }: Props) => {
  const still = useAppSelector(state => state.theme.motion === Motion.Off) && MOVING.includes(type);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const read = useEffectEvent((width: number, height: number) => onSize?.(width, height));

  // A file's address is made while it is shown, and let go after.
  useEffect(() => {
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    const picture = img.current ?? new Image();

    const draw = () => {
      const { naturalWidth: width, naturalHeight: height } = picture;
      const frame = canvas.current;

      if (width && height) {
        read(width, height);
      }

      if (frame && width && height) {
        const scale = Math.min(1, STILL_PX / Math.max(width, height));

        frame.width = Math.round(width * scale);
        frame.height = Math.round(height * scale);
        frame.getContext('2d')?.drawImage(picture, 0, 0, frame.width, frame.height);
      }
    };

    picture.addEventListener('load', draw);
    picture.src = url;

    return () => {
      picture.removeEventListener('load', draw);
      picture.removeAttribute('src');

      if (url !== source) {
        URL.revokeObjectURL(url);
      }
    };
  }, [source, still]);

  return still
    ? <canvas ref={canvas} className={className} style={style} width={0} height={0} aria-hidden="true" />
    : <img ref={img} className={className} style={style} alt="" />;
};
