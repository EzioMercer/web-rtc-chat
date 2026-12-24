import { openManual } from './openManual.mjs';

const code = async (page) => {
  await page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10);

  return page.locator('textarea').nth(1).inputValue();
};

// Connects two pages by hand-copied codes (no relays): `a` hosts. Opens their manual connection first if needed.
export const connect = async (a, b) => {
  for (const page of [a, b]) {
    if (!await page.getByRole('button', { name: 'Host' }).isVisible()) {
      await openManual(page);
    }
  }

  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
};
