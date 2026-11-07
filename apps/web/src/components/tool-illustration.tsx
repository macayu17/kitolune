import { artworkThumb, toolArtwork } from '../lib/tool-artwork';

export function ToolIllustration({
  id,
  category = 'pdf',
  sizes = '(max-width: 760px) 120px, 224px',
}: {
  id: string;
  category?: string;
  sizes?: string;
}) {
  const src = toolArtwork(id, category);
  return (
    <img
      className="tool-illustration"
      src={src}
      srcSet={`${artworkThumb(src)} 240w, ${src} 480w`}
      sizes={sizes}
      alt=""
      width={768}
      height={512}
      loading="lazy"
    />
  );
}
