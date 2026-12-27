import { useEffect, useState } from 'react';
import { smallerOf } from '../../../core/media/smaller/smallerOf.ts';
import type { Smaller } from '../../../core/media/smaller/types.ts';

// The smaller copy of a chosen file, made while the window shows it if `wanted`: undefined until it is, null if the
// file is sent as it is (see smallerOf).
export const useSmaller = (file: File, wanted: boolean): Smaller | null | undefined => {
  const [made, setMade] = useState<{ file: File; smaller: Smaller | null }>();

  useEffect(() => {
    if (!wanted) {
      return undefined;
    }

    let shown = true;

    void smallerOf(file).done.then((smaller) => {
      if (shown) {
        setMade({ file, smaller });
      }
    });

    return () => {
      shown = false;
    };
  }, [file, wanted]);

  return made?.file === file ? made.smaller : undefined;
};
