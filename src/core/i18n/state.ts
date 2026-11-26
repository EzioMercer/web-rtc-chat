import en from '../../locales/en.json';
import { ENGLISH } from './languageFiles.ts';
import type { Texts } from './types.ts';

// The language files loaded so far, by code. Kept here rather than in Redux: they are big and never saved.
export const loadedTexts = new Map<string, Texts>([[ENGLISH, en]]);
