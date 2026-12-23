// Rebuilds examples/cafe from the made-up café, using the real command-line version.
import { cpSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url));
if (process.argv[2] !== 'child') {
  rmSync(join(here, 'examples/cafe'), { recursive: true, force: true });
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'child', 'oliveandfig.example', '--out', join(here, 'examples/cafe'), '--full', '--snippet', '--unblock', 'all'], { stdio: 'inherit' });
  cpSync(join(here, 'packages/core/test/fixtures/cafe/robots.txt'), join(here, 'examples/cafe/robots-before.txt'));
  process.exit(r.status ?? 1);
}
const site = join(here, 'packages/core/test/fixtures/cafe');
globalThis.fetch = async (url) => {
  const path = new URL(url).pathname;
  const file = [path, `${path}.html`, join(path, 'index.html')].map((p) => join(site, p)).find((f) => existsSync(f) && statSync(f).isFile());
  const r = new Response(file ? readFileSync(file) : 'Not found', { status: file ? 200 : 404, headers: { 'content-type': !file || file.endsWith('.html') ? 'text/html' : 'text/plain' } });
  Object.defineProperty(r, 'url', { value: String(url) });
  return r;
};
process.argv.splice(2, 1);
await import(join(here, 'packages/cli/dist/legible.js'));
