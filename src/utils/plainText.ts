// Letters without case or accents, for searches: "e" finds "É" and "ё" is found by "е".
export const plainText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
