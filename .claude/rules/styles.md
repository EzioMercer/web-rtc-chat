---
paths:
  - "src/**/*.css"
  - "src/ui/**"
  - "src/features/**/*.tsx"
  - "src/features/**/*.ts"
  - "src/hooks/useRoving.ts"
  - "src/utils/giveFocusBack.ts"
  - "src/utils/nextByArrow.ts"
  - "src/styles/**"
  - "src/core/theme/**"
  - "index.html"
---

# Themes and accessibility

## Themes

- `<html data-theme>` (`Look`: light, dark, light-contrast, dark-contrast) picks the theme: `index.html`'s small script
  before the first paint, then `startTheme` / `chooseTheme` (`store/thunks/theme`), which follow the device while a
  choice is System. A part of the page can have a theme of its own by the same attribute (calls are always dark:
  `darkLook`).
- A component's CSS uses only the names of a theme, `sizes.css` and `media.css`: never a colour, a core colour, or a
  test for dark mode. A new colour is a new name in all four themes (`tests/unit/themes.test.ts` checks that they have
  the same names, that nothing else is used, and the contrast of every pair of text and
  surface: add new pairs to `core/theme/colors/pairs.ts`).
- Our bubble gives the ordinary names other values (`.mine` in MessageRow: `--text-soft` is `--mine-text-soft` in it),
  so what is drawn in a bubble needn't know whose it is.
- The app's colour can be chosen (`ThemeSettings.colors`; null: our own blue, the values in the files as they are).
  `colorsCss` (`core/theme/colors`) makes the page's `<style id="colors">` from it: every blue, navy, grey and violet
  core colour in its hue, each exactly as bright as ours (WCAG's luminance), so every contrast stays; and in light and
  dark the colour itself on buttons and our bubbles, with white or black words. It is saved with the choice, for the
  first paint, and made again after an update (`refreshColors`). So: a button in the app's colour is `--fill-accent`
  with `--text-on-accent` and a line of `--stroke-button-accent` (seen when it is too close to the page's colour); a
  small mark (tick, count, bar) is `--fill-mark` with `--text-on-fill`; a name that must not follow it (the map's) uses
  none of those core colours. `themes.test.ts` checks every pair with hundreds of chosen colours.
- Or a colour file says every colour (`colors.main`: null). `writeColors` makes one of our own style files, so their
  comments are read by anyone (no names of our code there), and a name in a theme's file is a colour, or a `shadow-` or
  `line-`. `readColors` takes only names we know and plain colours from it (`isColorValue`: a stranger's file must not
  load or hide anything) and keeps what differs from ours. What is hard to see with it (`weakPairs`) is said, and in
  those themes the windows with Dialog's `ownColors` keep ours, so there is a way back.
- In a palette forced by the system (`forced-colors`) `forced.css` gives every name one of the system's colours; what
  only a pale colour tells apart (an avatar) gets a line there: `--stroke-forced`, or an outline.
- What is chosen in a list has a shade (`--surface-selected`) and a line around it (`--stroke-selected`,
  `--line-selected` wide): none in the ordinary themes, 2px with higher contrast and in a forced palette, where the shade
  is too weak. The keyboard's outline takes its place, as wide: one frame, never two, told apart by its colour (3 to 1).
- `<html data-motion>` (`Motion`: on, off), set with the theme, says if things may move: `prefers-reduced-motion` is
  never used in a style. A transition takes `--motion-fast` or `--motion-slow` (nothing when off); an animation needs a
  `:global([data-motion='off'])` rule (`tests/unit/motion.test.ts`), code reads `state.theme.motion`.

## Accessibility

- WCAG 2.2 AA everywhere, AAA for text with higher contrast. Nothing is told by colour alone.
- Sizes follow the text the browser is set to: `rem` for text and what is around it (`rem()` in code, `Icon` and
  `Avatar` do it), also in width queries; `px` only for lines, corners and gaps. A bar has a least height, never a fixed
  one.
- What can be tapped is at least `--size-tap` (44 px) both ways, or gets it with an `::after` around it.
- Never `outline: none`: `focus.css` draws the outline; `--focus-offset: -2px` where a scrolling list would cut it.
- Everything works by keyboard. A menu is `ui/Menu`; many buttons together are one Tab stop (`useRoving`); the messages
  are one too (`useMessageKeys`, `setTabStops`: the message, then its own links and buttons, up and down between
  them). On a phone messages take no focus: a tap would close the text field's keyboard. What a hold, a drag or a swipe
  does has a button too. After something with the focus goes away, `giveFocusBack`.
- Everything has a name. One seen on a button is in its name (IconButton's caption), so it can be spoken; a picture of
  something named beside it says nothing (Avatar). The open chat is the page's main part (`role="main"`), the list
  without one (on a phone, only one of them shows). `aria-label` only on what has a role, else `Hidden`. A message is an
  `article` named by who wrote it and its bubble; while selecting, a `checkbox` with nothing in it to use (`inert`).
- What changes by itself is said: `announce`, `Status`, `ErrorText`, never a live region made together with its words.
  A field's error goes to the field (`TextField`'s `error`, `FieldNote`), so it is read with it.
- Axe finds nothing on any screen (`scripts/e2e-a11y.mjs`): add a new screen there.
