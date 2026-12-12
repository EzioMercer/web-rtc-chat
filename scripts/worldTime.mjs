// The services the app asks for the world's time (src/core/time/config.ts' TIME_SOURCES), answered or blocked by a
// test: a test that sets the page's clock blocks them, so the app goes by that clock (see core/time). Its context
// must block service workers (`serviceWorkers: 'block'`): Firefox and WebKit let the app's worker make the requests
// itself, past these routes.
const isTimeRequest = (url) => {
  const { hostname, pathname } = new URL(url);

  return (hostname === 'cloudflare.com' && pathname === '/cdn-cgi/trace')
    || (hostname.endsWith('jsdelivr.net') && pathname.startsWith('/npm/jquery@'))
    || hostname === 'timeapi.io';
};

const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' };

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// No service answers (as offline, or where all are blocked). `target`: a browser context or a page.
export const blockWorldTime = target => target.route(isTimeRequest, route => route.abort());

// Each service answers as it would (the trace, a Date header, timeapi.io's fields) with `time(hostname)`, ms since
// 1970, read when asked; null makes that one fail. `delay(hostname)`: ms before it answers. `answers.count`: how many
// answered.
export const fakeWorldTime = async (target, time, delay = () => 0) => {
  const answers = { count: 0 };

  await target.route(isTimeRequest, async (route) => {
    const { hostname } = new URL(route.request().url());
    const wait = delay(hostname);

    if (wait) {
      await pause(wait);
    }

    const at = time(hostname);

    if (at === null) {
      await route.abort().catch(() => undefined);

      return;
    }

    answers.count += 1;

    const d = new Date(at);
    const answer = hostname === 'cloudflare.com'
      ? { headers: CORS, body: `fl=1\nh=cloudflare.com\nts=${(at / 1000).toFixed(3)}\n` }
      : hostname === 'timeapi.io'
        ? {
            headers: { ...CORS, 'content-type': 'application/json' },
            body: JSON.stringify({
              year: d.getUTCFullYear(),
              month: d.getUTCMonth() + 1,
              day: d.getUTCDate(),
              hour: d.getUTCHours(),
              minute: d.getUTCMinutes(),
              seconds: d.getUTCSeconds(),
              milliSeconds: d.getUTCMilliseconds(),
              timeZone: 'UTC',
            }),
          }
        // A Date header has whole seconds, written within the second after the time (the app takes its middle).
        : { headers: { ...CORS, date: new Date(at - 500).toUTCString() }, body: '' };

    // The page may have stopped waiting meanwhile.
    await route.fulfill({ status: 200, ...answer }).catch(() => undefined);
  });

  return answers;
};
