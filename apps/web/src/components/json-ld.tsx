export function JsonLd({ data }: { data: object | null }) {
  if (!data) return null;
  // Escaping `<` keeps page text from closing the data block early.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
