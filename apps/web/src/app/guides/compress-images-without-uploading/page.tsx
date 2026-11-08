import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/guides/compress-images-without-uploading/',
  'How to compress images without uploading them | Kitolune',
  'Shrink photos and screenshots on your own device: when to compress, when to resize, and what happens to transparency.',
);

export default function CompressImagesWithoutUploadingGuide() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">How to compress images without uploading them</h1>
      <p className="mt-4 text-lg">
        Photos from a phone are often several megabytes, too big for a form upload or an email.
        Kitolune makes them smaller inside your browser, using the browser&apos;s own image engine,
        so the pictures stay on your device.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Pick the right tool</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <a className="underline" href="/images/image-compress/">
            Compress image
          </a>{' '}
          keeps the pixel size and saves a JPEG at 80 percent quality. Best for photos.
        </li>
        <li>
          <a className="underline" href="/images/image-resize/">
            Resize image
          </a>{' '}
          scales the long edge down to the size you set and saves PNG. Best when the image is simply
          larger than it needs to be, or has transparency.
        </li>
        <li>
          <a className="underline" href="/images/batch-image-compress/">
            Batch image compressor
          </a>{' '}
          handles several images in one go.
        </li>
      </ul>
      <p className="mt-3 text-muted">
        For a photo going to a website or an email, resizing to around 1600 to 2000 pixels on the
        long edge usually saves more than compression alone.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Compress on your device</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
        <li>
          Open{' '}
          <a className="underline" href="/images/image-compress/">
            Compress image
          </a>
          .
        </li>
        <li>Select Choose an image. The smaller JPEG is made right away.</li>
        <li>Check the preview, then select Download.</li>
      </ol>
      <h2 className="mt-8 text-2xl font-semibold">Good to know</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>JPEG has no transparency, so transparent areas become white when you compress.</li>
        <li>
          Images over 20 MiB, 8192 pixels on an edge or 16 million pixels are refused, as are
          animated GIFs.
        </li>
        <li>Resizing never enlarges a small image, because enlarging only adds blur.</li>
        <li>
          Camera details such as location are not copied into the new file. That is a side effect of
          redrawing the image, not a guaranteed privacy scrub.
        </li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">Check it yourself</h2>
      <p className="mt-3 text-muted">
        Finish{' '}
        <a className="underline" href="/offline/">
          offline setup
        </a>
        , turn off your Wi-Fi and compress an image. A tool that needed a server could not finish.
      </p>
      <p className="mt-8">
        <a className="underline" href="/images/image-compress/">
          Compress an image on your device
        </a>{' '}
        ·{' '}
        <a className="underline" href="/how-it-works/">
          How local processing works
        </a>
      </p>
    </main>
  );
}
