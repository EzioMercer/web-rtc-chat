import { useContext } from 'react';
import { PageContext } from './PageContext.ts';

// The page this is drawn in: the app's, or a player's tab.
export const usePage = () => useContext(PageContext) ?? document;
