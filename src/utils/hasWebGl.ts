// Whether this browser can draw with WebGL, which the real map needs (some old or locked-down devices can't).
export const hasWebGl = (): boolean => {
  try {
    const canvas = document.createElement('canvas');

    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
};
