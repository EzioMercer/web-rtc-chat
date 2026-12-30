import { readFileSync } from 'node:fs';

type FetchEvent = { request: Request; respondWith: (answer: Response | Promise<Response>) => void };

// The app's service worker (public/sw.js) as it is, in this process. `toTab`: hears what it tells the app's tab.
// `ask`: its answer to a request of the page (`mode` 'navigate': of a tab going there), null when it leaves it to the
// browser; `tell`: a message from the page.
export const startWorker = (toTab: (event: MessageEvent) => void = () => undefined) => {
  const heard: Record<string, (event: never) => void> = {};

  const tab = {
    frameType: 'top-level',
    postMessage: (data: unknown, ports: MessagePort[]) => toTab({ data, ports } as unknown as MessageEvent),
  };

  const self = {
    location: { href: 'https://app.test/web-rtc-chat/sw.js', origin: 'https://app.test' },
    clients: { matchAll: () => Promise.resolve([tab]) },
    addEventListener: (type: string, hear: (event: never) => void) => {
      heard[type] = hear;
    },
  };

  new Function('self', readFileSync('public/sw.js', 'utf8'))(self);

  return {
    ask: async (path: string, headers: Record<string, string> = {}, mode = 'no-cors'): Promise<Response | null> => {
      let answer: Response | Promise<Response> | null = null;
      const event: FetchEvent = {
        // Node's own Request leaves out a Range header set by a page.
        request: { url: `https://app.test${path}`, headers: new Headers(headers), mode } as Request,
        respondWith: (given) => {
          answer = given;
        },
      };

      heard.fetch(event as never);

      return answer;
    },
    tell: (data: unknown, ports: MessagePort[]) => heard.message({ data, ports } as never),
  };
};
