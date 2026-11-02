import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { expect, it } from 'vitest';

const source = await readFile('packages/offline-manager/src/service-worker.js', 'utf8');
const asset = (url: string, content: string) => ({
  url,
  bytes: Buffer.byteLength(content),
  sha256: createHash('sha256').update(content).digest('hex'),
});

it.each(['new-core', 'active-core'])(
  'failed installation preserves preexisting caches when installing %s',
  async (version) => {
    const sharedName = 'kitolune-pack-merge-pdf-shared';
    const activeCore = new Map([['/', new Response('active shell')]]);
    const sharedPack = new Map([['/merge.js', new Response('merge worker')]]);
    const storage = new Map([
      ['kitolune-core-active-core', activeCore],
      [sharedName, sharedPack],
    ]);
    const caches = {
      keys: async () => [...storage.keys()],
      delete: async (name: string) => storage.delete(name),
      open: async (name: string) => {
        if (!storage.has(name)) storage.set(name, new Map());
        const entries = storage.get(name)!;
        return {
          match: async (url: string) => entries.get(url)?.clone(),
          put: async (url: string, response: Response) => entries.set(url, response),
        };
      },
    };
    let installing: Promise<unknown> | undefined;
    const context = vm.createContext({
      MANIFEST: {
        coreVersion: version,
        coreAssets: [asset('/missing.js', 'expected shell')],
        packs: [
          { id: 'merge-pdf', version: 'shared', assets: [asset('/merge.js', 'merge worker')] },
        ],
      },
      self: {
        location: { origin: 'https://kitolune.invalid' },
        addEventListener: (name: string, listener: (event: unknown) => void) => {
          if (name === 'install')
            listener({
              waitUntil: (work: Promise<unknown>) => {
                installing = work;
              },
            });
        },
      },
      caches,
      crypto: webcrypto,
      URL,
      Request,
      Response,
      fetch: async () => new Response('missing', { status: 503 }),
    });
    vm.runInContext(source, context);
    expect(installing).toBeDefined();
    await expect(installing).rejects.toThrow('Offline installation failed');
    expect(storage.has(sharedName), 'Shared merge pack must survive failed update').toBe(true);
    expect(
      storage.has('kitolune-core-active-core'),
      'Active shell must survive failed update',
    ).toBe(true);
    expect(await storage.get(sharedName)!.get('/merge.js')!.text()).toBe('merge worker');
    expect(await activeCore.get('/')!.text()).toBe('active shell');
    if (version === 'new-core') expect(storage.has('kitolune-core-new-core')).toBe(false);
  },
);
