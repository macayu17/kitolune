import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function scriptType(attributes) {
  const match = attributes.match(/(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim().toLowerCase();
}

export function isExecutableScript(attributes) {
  return ['', 'module', 'text/javascript', 'application/javascript'].includes(
    scriptType(attributes),
  );
}

export function externalizeScripts(html, emit) {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (tag, attributes, body) => {
    if (/(?:^|\s)src\s*=/i.test(attributes) || !body.trim()) return tag;
    // Keep modules inline: moving them would change relative import resolution.
    if (!isExecutableScript(attributes) || scriptType(attributes) === 'module') return tag;
    const hash = createHash('sha256').update(body).digest('hex');
    const url = `/_next/static/kitolune-inline/${hash}.js`;
    emit(url, body);
    // Inline classic scripts execute in parser order, even if they have async/defer.
    const ordered = attributes.replace(
      /\s+(?:async|defer)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s]+))?(?=\s|$)/gi,
      '',
    );
    return `<script${ordered} src="${url}"></script>`;
  });
}

async function main() {
  const out = fileURLToPath(new URL('../apps/web/out/', import.meta.url));
  const scripts = new Map();
  let pages = 0;
  const visit = async (directory) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await visit(file);
      else if (entry.name.endsWith('.html')) {
        const original = await readFile(file, 'utf8');
        const transformed = externalizeScripts(original, (url, body) => scripts.set(url, body));
        if (original !== transformed) {
          await writeFile(file, transformed);
          pages += 1;
        }
      }
    }
  };
  await visit(out);
  await mkdir(path.join(out, '_next/static/kitolune-inline'), { recursive: true });
  for (const [url, body] of scripts) await writeFile(path.join(out, url.slice(1)), body);
  console.log(
    `Externalized inline JavaScript: ${scripts.size} shared/local assets across ${pages} HTML files.`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main();
