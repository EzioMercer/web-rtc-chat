import { hasKeyboard } from './hasKeyboard.ts';

// The keys that open this computer's emoji panel (each one way to do it), or none where we can't say: phones and
// tablets have an emoji key on their keyboard, and other systems differ by desktop. iPads may say they are Macs;
// touch gives them away. Key names are as printed on the keys, in every language.
export const emojiPanelKeys = (): string[] => {
  if (!hasKeyboard()) {
    return [];
  }

  if (/Windows/.test(navigator.userAgent)) {
    return ['Win + ;', 'Win + .'];
  }

  if (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints <= 1) {
    return ['Control + Command + Space'];
  }

  return [];
};
