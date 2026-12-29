// Opens Settings, Privacy and there the window of `what` ("Read marks"), and chooses `who` may: "My contacts" or
// "Nobody"; with `except`, also ticks exactly these contacts under Except and saves. Leaves Privacy open. Resolves what
// the row said before and says now.
export const choosePrivacy = async (page, what, who, except = null) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Privacy', exact: true }).click();

  const row = page.getByRole('dialog', { name: 'Privacy' }).getByRole('button', { name: new RegExp(`^${what}`) });

  const says = async () => (await row.innerText()).replace(what, '').trim();

  const before = await says();
  const window = page.getByRole('dialog', { name: what });

  await row.click();
  await window.getByRole('radio', { name: who }).click();

  if (except) {
    const list = page.getByRole('dialog', { name: 'Except', exact: true });

    await window.getByRole('button', { name: /^Except/ }).click();

    for (const box of await list.getByRole('checkbox').all()) {
      await box.uncheck();
    }

    for (const name of except) {
      await list.getByRole('checkbox', { name }).check();
    }

    await list.getByRole('button', { name: 'Save' }).click();
    await list.waitFor({ state: 'detached' });
  }

  await page.keyboard.press('Escape');
  await window.waitFor({ state: 'detached' });

  return { before, now: await says() };
};
