import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Fetcher } from '../src';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

type Answer = { status?: number; body?: string | Uint8Array; type?: string; headers?: Record<string, string>; redirect?: string };

/** A pretend website: files from a fixture folder, plus any special answers. */
export function fakeSite(folder: string, host: string, special: Record<string, Answer> = {}) {
  const asked: string[] = [];
  const fetch: Fetcher = async (url) => {
    asked.push(url);
    const u = new URL(url);
    const s = special[url] ?? special[u.pathname];
    if (s?.redirect) {
      const r = await fetch(s.redirect);
      asked.pop();
      return r;
    }
    if (s) {
      const body = typeof s.body === 'string' ? new TextEncoder().encode(s.body) : (s.body ?? new Uint8Array());
      return { url, status: s.status ?? 200, headers: { 'content-type': s.type ?? 'text/html', ...s.headers }, body };
    }
    if (u.hostname !== host) throw new Error(`no such host: ${u.hostname}`);
    const base = join(FIXTURES, folder, decodeURIComponent(u.pathname));
    const file = [base, `${base}.html`, join(base, 'index.html')].find((f) => existsSync(f) && statSync(f).isFile());
    if (!file) return { url, status: 404, headers: { 'content-type': 'text/html' }, body: new TextEncoder().encode('<h1>Not found</h1>') };
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.xml') ? 'application/xml' : 'text/plain';
    return { url, status: 200, headers: { 'content-type': type }, body: readFileSync(file) };
  };
  return { fetch, asked };
}

export const CAFE = 'https://oliveandfig.example/';
export const cafe = (special?: Record<string, Answer>) => fakeSite('cafe', 'oliveandfig.example', special);
export const plumber = (special?: Record<string, Answer>) => fakeSite('plumber', 'brightpipe.example', special);
