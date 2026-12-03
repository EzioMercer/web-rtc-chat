import { FETCH_TIMEOUT_MS } from './config.ts';
import { MapFetchError } from './MapFetchError.ts';
import { MapStatus } from './MapStatus.ts';

// Downloads one file of the real map from OpenFreeMap (the only place the map is fetched). No cookies or referrer
// go with it. An empty answer (a piece of open sea, say) is an empty file.
export const fetchMapFile = async (url: string, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> => {
  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let response: Response;

  try {
    response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }

    throw new MapFetchError(navigator.onLine ? MapStatus.Down : MapStatus.Offline);
  }

  if (response.status === 204 || response.status === 404) {
    return new Uint8Array();
  }

  if (!response.ok) {
    throw new MapFetchError(MapStatus.Down);
  }

  return new Uint8Array(await response.arrayBuffer());
};
