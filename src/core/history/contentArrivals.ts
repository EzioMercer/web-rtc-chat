export type FileRef = { chat: string; id: string };

let listener: (files: FileRef[]) => void = () => undefined;

// Told when the content of files still to come from a backup (see restores) is here, or won't come any more.
export const contentArrivals = {
  listen: (heard: typeof listener) => {
    listener = heard;
  },
  tell: (files: FileRef[]) => {
    if (files.length) {
      listener(files);
    }
  },
};
