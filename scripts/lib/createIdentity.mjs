// The setup screen passed, up to the empty chat list. `protection`: the one chosen, by its title; `arabic`: on a
// device that speaks it (only with no protection).
export const createIdentity = async (page, { protection = 'No protection', arabic = false } = {}) => {
  await page.getByText(arabic ? 'بلا حماية' : protection, { exact: true }).click();
  await page.getByRole('button', { name: arabic ? 'إنشاء هويتي' : 'Create my identity' }).click();
  await page.getByRole('button', { name: arabic ? 'الإعدادات' : 'Settings' }).waitFor();
};
