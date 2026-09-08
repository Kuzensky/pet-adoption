import { ScrollViewStyleReset } from 'expo-router/html';
export default function Html({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#315C46" />
        <meta
          name="description"
          content="Meet your next companion. Thoughtful shelter adoption, human-reviewed applications, and private animal rescue reporting."
        />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icon.svg" />
        <title>Kindred — A place to belong</title>
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
