// One rem at the usual text size.
const REM_PX = 16;

// A size given in pixels at the usual text size, as one that grows with the text the browser is set to.
export const rem = (px: number) => `${px / REM_PX}rem`;
