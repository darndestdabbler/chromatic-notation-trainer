import { appTitle } from '@cnt/core';
import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/** The web pages' description, which a search engine or a shared link shows. */
const DESCRIPTION =
  'Learn to read a chromatic notation and play from it: short exercises heard and then played, the fingering shown, and then songs.';

/** The page the web export writes every screen into: Expo Router's own, with a title and a description. */
export default function Html({ children }: PropsWithChildren) {
  // The page's icon, styles and scripts, which the export hands over to be placed.
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>{appTitle}</title>
        <meta name="description" content={DESCRIPTION} />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
