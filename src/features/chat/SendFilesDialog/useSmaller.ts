import { useEffect, useState } from 'react';
import { previewSmaller } from '../../../core/media/smaller/previewSmaller.ts';
import type { Preview } from '../../../core/media/smaller/types.ts';

// What will become of a chosen file if it goes smaller (`wanted`): undefined until that is known (see previewSmaller).
export const useSmaller = (file: File, wanted: boolean): Preview | undefined => {
  const [known, setKnown] = useState<{ file: File; preview: Preview }>();

  useEffect(() => {
    if (!wanted) {
      return undefined;
    }

    let shown = true;

    void previewSmaller(file).then((preview) => {
      if (shown) {
        setKnown({ file, preview });
      }
    });

    return () => {
      shown = false;
    };
  }, [file, wanted]);

  return known?.file === file ? known.preview : undefined;
};
