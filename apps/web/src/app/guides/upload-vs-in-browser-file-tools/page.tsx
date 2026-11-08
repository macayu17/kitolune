import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/guides/upload-vs-in-browser-file-tools/',
  'Upload-based vs in-browser file tools: an honest comparison | Kitolune',
  'What changes when a PDF or image tool runs in your browser instead of on a server: privacy, offline use, speed, file limits and features.',
);

const rows: Array<[string, string, string]> = [
  [
    'Where your file goes',
    'Uploaded to the service, processed on its server, then usually deleted after a while.',
    'Read by the page inside your browser tab. There is no server step to receive it.',
  ],
  [
    'What you have to trust',
    'The service’s storage, staff access, retention policy and security.',
    'The page’s code and your own device. You can check the network yourself.',
  ],
  [
    'Works offline',
    'No. Every job needs a connection.',
    'Yes, after a one-time offline setup, for tools marked as offline-ready.',
  ],
  [
    'Speed',
    'Depends on your upload speed and the server’s queue.',
    'Depends on your device. No upload wait, but an old phone is slower than a server.',
  ],
  [
    'Big files',
    'Servers can handle very large files.',
    'Limited by browser memory. Kitolune caps most PDF tools at 32 MiB.',
  ],
  [
    'Features',
    'Can run heavy software, such as Word to PDF conversion or OCR.',
    'Some conversions are not possible yet. Kitolune lists them as coming soon rather than sending files away.',
  ],
];

export default function UploadVsInBrowserGuide() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">
        Upload-based vs in-browser file tools: an honest comparison
      </h1>
      <p className="mt-4 text-lg">
        Most free online PDF and image tools work by uploading your file. Kitolune&apos;s tools run
        inside your browser instead. Neither approach is better at everything, so here is what
        actually changes.
      </p>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="visually-hidden">
            Upload-based tools compared with in-browser tools
          </caption>
          <thead>
            <tr>
              <th scope="col" className="border-b py-2 pr-4">
                &nbsp;
              </th>
              <th scope="col" className="border-b py-2 pr-4">
                Upload-based tool
              </th>
              <th scope="col" className="border-b py-2">
                In-browser tool
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([topic, upload, local]) => (
              <tr key={topic}>
                <th scope="row" className="border-b py-2 pr-4 align-top">
                  {topic}
                </th>
                <td className="border-b py-2 pr-4 align-top text-muted">{upload}</td>
                <td className="border-b py-2 align-top text-muted">{local}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-8 text-2xl font-semibold">When an in-browser tool is the better choice</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>The file is private: contracts, IDs, medical or financial records, client work.</li>
        <li>Your workplace does not allow uploading documents to outside services.</li>
        <li>You are on a slow or metered connection, or offline.</li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">When an upload-based tool may suit you better</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>You need a conversion a browser cannot do yet, such as Word to PDF.</li>
        <li>The file is larger than your browser can hold in memory.</li>
        <li>The file is not sensitive and you already trust the service.</li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">How to tell which kind you are using</h2>
      <p className="mt-3 text-muted">
        Open your browser&apos;s developer tools, go to Network, and run the tool. An upload-based
        tool sends a large request carrying your file. An in-browser tool loads its own code and
        nothing else. You can also turn off your Wi-Fi after the page has loaded: only an in-browser
        tool can still finish.
      </p>
      <p className="mt-8">
        <a className="underline" href="/tools/">
          Browse all tools
        </a>{' '}
        ·{' '}
        <a className="underline" href="/how-it-works/">
          How local processing works
        </a>
      </p>
    </main>
  );
}
