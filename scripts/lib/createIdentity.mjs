// The setup screen passed, up to the empty chat list. `protection`: the one chosen, by its title; `arabic`: on a
// device that speaks it (only with no protection); `windows` false: without waiting for the file with the windows that
// a start doesn't need (see src/features/later). A person hardly ever opens one before it is here, a test would.
export const createIdentity = async (page, { protection = 'No protection', arabic = false, windows = true } = {}) => {
  await page.getByText(arabic ? 'بلا حماية' : protection, { exact: true }).click();
  await page.getByRole('button', { name: arabic ? 'إنشاء هويتي' : 'Create my identity' }).click();
  await page.getByRole('button', { name: arabic ? 'الإعدادات' : 'Settings' }).waitFor();

  if (windows) {
    await page.evaluate(async () => {
      const { laterWindows } = await import('/web-rtc-chat/src/features/later/laterWindows.ts');

      await laterWindows.load();
    });
  }
};
