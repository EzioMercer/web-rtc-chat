import type { GeoPoint } from '../chat/types.ts';
import { AppError } from '../i18n/AppError.ts';
import {
  CACHE_SIZE,
  MAX_ANSWER_CHARS,
  MAX_QUERY_CHARS,
  SEARCH_GAP_MS,
  SEARCH_LIMIT,
  SEARCH_TIMEOUT_MS,
  SEARCH_URL,
} from './config.ts';
import type { FoundPlace } from './FoundPlace.ts';
import { parsePlaces } from './parsePlaces.ts';
import { roughArea } from './roughArea.ts';

// When the last search was sent (performance.now()), and the searches waiting their turn, one after another.
let lastAt = -Infinity;
let queue: Promise<unknown> = Promise.resolve();
// Answers by search (words, language, area), the oldest first.
const answers = new Map<string, FoundPlace[]>();

const keep = (key: string, places: FoundPlace[]) => {
  answers.set(key, places);

  if (answers.size > CACHE_SIZE) {
    answers.delete(answers.keys().next().value as string);
  }
};

const ask = async (url: string): Promise<FoundPlace[]> => {
  let response: Response;

  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
      credentials: 'omit',
      // Only the site's address: Nominatim asks each app to say who it is.
      referrerPolicy: 'strict-origin',
    });
  } catch {
    throw new AppError(navigator.onLine ? 'location.search.down' : 'location.search.offline');
  }

  if (!response.ok) {
    throw new AppError('location.search.down');
  }

  try {
    const body = await response.text();

    if (body.length > MAX_ANSWER_CHARS) {
      throw new Error('Too long');
    }

    return parsePlaces(JSON.parse(body));
  } catch {
    throw new AppError('location.search.down');
  }
};

// Finds places by their address or name with Nominatim (the only place it is asked): the words, the app's language
// for the names, and the rough area around `near` (see roughArea), where places come first; far ones still come.
// One search at a time, at least SEARCH_GAP_MS apart (a quicker one waits its turn), and each search's answer kept,
// so asking the same again sends nothing. Fails with an AppError: offline, or the service not answering.
export const searchPlaces = async (query: string, language: string, near: GeoPoint | null): Promise<FoundPlace[]> => {
  const words = query.trim().slice(0, MAX_QUERY_CHARS);
  const params = new URLSearchParams({
    'q': words,
    'format': 'jsonv2',
    'limit': String(SEARCH_LIMIT),
    'accept-language': language,
  });

  if (near) {
    params.set('viewbox', roughArea(near).join(','));
    params.set('bounded', '0');
  }

  const url = `${SEARCH_URL}?${params}`;
  const kept = answers.get(url);

  if (kept) {
    return kept;
  }

  if (!navigator.onLine) {
    throw new AppError('location.search.offline');
  }

  const turn = queue.then(async () => {
    // The same search may have been waiting behind itself.
    const known = answers.get(url);

    if (known) {
      return known;
    }

    const wait = lastAt + SEARCH_GAP_MS - performance.now();

    if (wait > 0) {
      await new Promise(resolve => setTimeout(resolve, wait));
    }

    lastAt = performance.now();

    const places = await ask(url);

    keep(url, places);

    return places;
  });

  queue = turn.catch(() => undefined);

  return turn;
};
