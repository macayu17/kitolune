import './network-lockdown';
import { renderSignature } from '../lib/signature-render';
import { renderScreenshot } from '../lib/screenshot-render';
import {
  renderImageBytes,
  type ImageFile,
  type ImageOptions,
  type ImageRequest,
  type ImageRegion,
} from '../lib/image-render';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = (event) => {
  void (async () => {
    try {
      if ((event.data as { kind?: unknown } | null)?.kind === 'signature') {
        const result = renderSignature(event.data);
        scope.postMessage(
          result,
          result.shots.map((shot) => shot.buffer),
        );
        return;
      }
      if ((event.data as { kind?: unknown } | null)?.kind === 'screenshot') {
        const result = await renderScreenshot(event.data);
        scope.postMessage(result, [
          ...result.shots.map((shot) => shot.buffer),
          ...(result.thumbnail ? [result.thumbnail.buffer] : []),
        ]);
        return;
      }
      const request = readRequest(event.data);
      const result = await renderImageBytes(request.id, request.files, request.options);
      const transfer = result.shots.map((shot) => shot.buffer);
      if (result.zip) transfer.push(result.zip.buffer);
      scope.postMessage(result, transfer);
    } catch (error) {
      scope.postMessage({
        error:
          error instanceof Error ? error.message.slice(0, 500) : 'The image could not be prepared.',
      });
    }
  })();
};

function readRequest(value: unknown): ImageRequest {
  if (!value || typeof value !== 'object') throw new Error('Choose an image.');
  const request = value as { id?: unknown; files?: unknown; options?: unknown };
  if (typeof request.id !== 'string' || !Array.isArray(request.files))
    throw new Error('Choose an image.');
  return {
    kind: 'render',
    id: request.id,
    files: request.files.map(readFile),
    options: readOptions(request.options),
  };
}

function readFile(value: unknown): ImageFile {
  if (!value || typeof value !== 'object') throw new Error('Choose an image.');
  const file = value as { name?: unknown; type?: unknown; buffer?: unknown };
  if (
    typeof file.name !== 'string' ||
    typeof file.type !== 'string' ||
    !(file.buffer instanceof ArrayBuffer)
  ) {
    throw new Error('Choose an image.');
  }
  return { name: file.name.slice(0, 180), type: file.type.slice(0, 80), buffer: file.buffer };
}

function readRegion(value: unknown): ImageRegion | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object') throw new Error('Check the capture edges.');
  const { left, top, right, bottom } = value as ImageRegion;
  if (
    ![left, top, right, bottom].every(Number.isFinite) ||
    left < 0 ||
    top < 0 ||
    right > 100 ||
    bottom > 100 ||
    left >= right ||
    top >= bottom
  )
    throw new Error('Check the capture edges.');
  return { left, top, right, bottom };
}

function readOptions(value: unknown): ImageOptions {
  const options = (value ?? {}) as Partial<ImageOptions>;
  const edge = Number(options.edge);
  const brightness = Number(options.brightness);
  const turn = Number(options.turn);
  const straighten = Number(options.straighten);
  const trim = Number(options.trim ?? 10);
  const level = Number(options.level ?? 245);
  if (![edge, brightness, turn, straighten, trim, level].every(Number.isFinite)) {
    throw new Error('The image settings are not valid.');
  }
  return {
    edge: Math.min(8192, Math.max(1, edge)),
    region: readRegion(options.region),
    dpi: options.dpi === 150 || options.dpi === 300 ? options.dpi : 72,
    brightness: Math.min(1, Math.max(-1, brightness)),
    turn,
    text: String(options.text ?? '').slice(0, 200),
    color: String(options.color ?? '').slice(0, 32),
    straighten: Math.min(15, Math.max(-15, straighten)),
    trim: Math.min(40, Math.max(1, trim)),
    level: Math.min(254, Math.max(180, level)),
  };
}
