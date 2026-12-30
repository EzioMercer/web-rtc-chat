import { createContext } from 'react';

// The page what is inside is drawn in, where that isn't the app's own: a player's tab (see usePage).
export const PageContext = createContext<Document | null>(null);
