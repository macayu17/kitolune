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

it('serves an older stylesheet from a previous core cache without forwarding unknown requests', async () => {
  const stylesheet = '/_next/static/chunks/old-release.css';
  const previousCore = 'kitolune-core-aaaaaaaaaaaaaaaa';
  const fetches: string[] = [];
  let onFetch!: (event: {
    request: Request;
    respondWith: (response: Promise<Response>) => void;
  }) => void;
  const origin = 'https://kitolune.invalid';
  vm.runInNewContext(source, {
    MANIFEST: {
      coreVersion: 'bbbbbbbbbbbbbbbb',
      coreAssets: [],
      packs: [{ id: 'merge-pdf', version: 'shared', assets: [] }],
    },
    self: {
      location: { origin },
      addEventListener: (name: string, handler: typeof onFetch) => {
        if (name === 'fetch') onFetch = handler;
      },
    },
    caches: {
      keys: async () => ['unrelated-cache', previousCore],
      open: async (name: string) => ({
        match: async (url: string) => {
          if (url === stylesheet && name === previousCore)
            return new Response('body { margin: 0 }');
          if (name === 'unrelated-cache') throw new Error('Unexpected cache lookup');
        },
      }),
    },
    URL,
    Request,
    Response,
    fetch: async (url: string) => {
      fetches.push(url);
      return new Response('unexpected');
    },
  });
  const request = (path: string) =>
    new Promise<Response>((resolve) =>
      onFetch({ request: new Request(origin + path), respondWith: resolve }),
    );
  expect(await (await request(stylesheet)).text()).toBe('body { margin: 0 }');
  expect((await request('/_next/static/chunks/missing.css')).type).toBe('error');
  expect((await request(`${stylesheet}?private=data`)).type).toBe('error');
  expect((await request('/unknown.js')).type).toBe('error');
  expect(fetches).toEqual([]);
});
