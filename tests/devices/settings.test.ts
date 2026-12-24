import { expect, it } from 'vitest';
import { createPair, MINUTE } from './harness/createPair.ts';

it('the choice whether video nobody looks at may stop is kept after a reload', async () => {
  const { anna, clock } = await createPair();

  anna.do(app => app.pauseUnseenVideoChosen(false));
  await clock.pass(MINUTE);
  await anna.reload();
  expect(anna.state.settings.pauseUnseenVideo).toBe(false);
});
