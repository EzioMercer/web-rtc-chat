import { Fragment, type ReactNode } from 'react';

type Props = {
  // A translated text whose {placeholders} for elements were left in (see translate).
  text: string;
  // The element for each such placeholder: a link, a button, a word in bold.
  parts: Record<string, ReactNode>;
};

// A sentence with elements inside it. Each language puts the {placeholders} where its word order needs them, and
// the elements' own words are texts of their own.
export const Rich = ({ text, parts }: Props) => (
  <>
    {text.split(/(\{\w+\})/).map((piece, i) => {
      const name = /^\{(\w+)\}$/.exec(piece)?.[1];

      return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
    })}
  </>
);
