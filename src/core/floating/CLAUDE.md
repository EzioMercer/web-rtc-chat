# core/floating

A window over all other programs (picture-in-picture), and what each browser can do of it: floatKind (a window with
anything of ours in it, only a <video>, or nothing), openFloat, closeFloat, floatingWindow (to draw in, by a portal:
features/calls/FloatingCall), dressWindow (the app's styles, theme and language in it, and in the player's tab; copyStyles: those that came since), setFloatingVideo. The window and
the video are in state.ts; whether it is open is `call.floating` in the store.
