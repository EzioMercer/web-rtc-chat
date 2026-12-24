// The manual connection's pane, where two browsers connect by codes copied by hand.
export const openManual = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
};
