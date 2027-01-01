// Run after the Astro build in Docker. Keep original bytes for identity requests.
import { readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

let files = 0;
for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:html|css|js|svg|json)$/.test(entry.name)) continue;

  const path = join(entry.parentPath, entry.name);
  const { mtime } = statSync(path);
  const plain = readFileSync(path);
  const encoded = gzipSync(plain, { level: 9 });
  if (encoded.length >= plain.length) continue;

  writeFileSync(path + '.gz', encoded);
  utimesSync(path + '.gz', mtime, mtime);
  files++;
}
console.log('Prepared gzip variants:', files);
