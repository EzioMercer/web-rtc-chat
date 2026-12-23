// What a field asks for, in the browser's own words: password managers and the browser fill it in by them.
export enum AutoComplete {
  Off = 'off',
  // The passphrase or password in use, asked again.
  CurrentPassword = 'current-password',
  // One being chosen: a password manager may suggest one and save it.
  NewPassword = 'new-password',
  FirstName = 'given-name',
  LastName = 'family-name',
}
