// The made-up microphones can sound like an echo to the app: its question, which would cover the buttons and the
// message box, is answered with No whenever it comes.
export const answerEcho = page => page.addLocatorHandler(
  page.getByRole('alertdialog', { name: 'They hear an echo' }),
  dialog => dialog.getByRole('button', { name: 'No', exact: true }).click(),
);
