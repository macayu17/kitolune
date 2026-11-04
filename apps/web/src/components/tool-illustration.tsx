import { toolArtwork } from '../lib/tool-artwork';

export function ToolIllustration({ id, category = 'pdf' }: { id: string; category?: string }) {
  return (
    <img
      className="tool-illustration"
      src={toolArtwork(id, category)}
      alt=""
      width={768}
      height={512}
      loading="lazy"
    />
  );
}
