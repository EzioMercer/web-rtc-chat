// Where the saved map lives in storage. Each piece is saved under a random id; the list (encrypted) says which piece
// of the map each id holds, so nothing in storage shows which places were looked at.
export const mapKeys = {
  all: 'map:',
  list: 'map:list',
  piece: (id: string) => `map:p:${id}`,
  pieces: 'map:p:',
};
