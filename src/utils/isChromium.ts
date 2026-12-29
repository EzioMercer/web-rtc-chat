// Chrome, Edge and the others built on Chromium, on computers and Android. Not Chrome on an iPhone: that is Safari
// inside, and says CriOS.
export const isChromium = () => /Chrome\/\d/.test(navigator.userAgent);
