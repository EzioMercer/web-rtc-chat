// Whether the user is in the app: its tab is shown and its window is the one they are using, not beside another one.
export const isInFront = () => !document.hidden && document.hasFocus();
