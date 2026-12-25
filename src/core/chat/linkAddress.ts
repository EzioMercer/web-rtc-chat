export type LinkAddress = {
  // Where the link goes, whole.
  href: string;
  // The site's name as the browser knows it: letters of other alphabets that look like ours don't look the same here
  // ("xn--…"), and what is written before an "@" isn't part of it.
  site: string;
  // The link as it was written, without the marks that turn the way text reads, which could make it look like another.
  text: string;
};

// Where a link found in a text goes (see findLinks): only to a web page, whatever was written. Null: nowhere.
export const linkAddress = (link: string): LinkAddress | null => {
  const whole = /^www\./i.test(link) ? `https://${link}` : link;

  if (!URL.canParse(whole)) {
    return null;
  }

  const { href, host, protocol } = new URL(whole);

  return protocol === 'https:' || protocol === 'http:'
    ? { href, site: host, text: link.replace(/\p{Bidi_Control}/gu, '') }
    : null;
};
