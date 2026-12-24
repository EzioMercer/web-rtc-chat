// The components that break when a test tells them to, only in the tests' build: with
// `window.broken = { Composer: 'words' }` Composer throws an error with these words the next time it is drawn (see
// e2e-failed.mjs). MessageText only does for the message with exactly these words.
const COMPONENTS = [
  'CallPanel',
  'ChatHeader',
  'Composer',
  'ContactList',
  'ContactsDialog',
  'MessageList',
  'MessageText',
  'Messenger',
];

export const breakable = () => ({
  name: 'breakable',
  // After React Compiler, which would keep what it read the first time.
  enforce: 'post',
  transform: {
    filter: { id: new RegExp(`[\\\\/](${COMPONENTS.join('|')})\\.tsx$`) },
    handler: (code, id) => {
      const [, name] = id.match(/([^\\/]+)\.tsx$/);
      const only = name === 'MessageText' ? ' && t0.text === words' : '';

      const breaks = code.replace(new RegExp(`const ${name} = [^\\n]*=> \\{`), start => `${start}
        const words = globalThis.broken?.${name};
        if (words${only}) throw new TypeError('Broken: "' + words + '"');`);

      if (breaks === code) {
        throw new Error(`${name}: its start isn't found`);
      }

      return { code: breaks, map: null };
    },
  },
});
