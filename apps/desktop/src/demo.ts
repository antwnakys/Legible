import type { Backend } from './backend';

const files = import.meta.glob('../../../packages/core/test/fixtures/cafe/**/*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const HOST = 'oliveandfig.example';
/** Set by downloading the zip: from then on the café has added its files, for "Check again". */
let installed = false;

export const demo: Backend = {
  /** ?delay=400 slows the reading down, for recordings. */
  delayMs: Number(new URLSearchParams(location.search).get('delay') ?? 60),
  async fetch(url) {
    const u = new URL(url);
    if (u.hostname !== HOST) throw new Error('offline');
    const answer = (status: number, type: string, text: string) => ({ url, status, headers: { 'content-type': type }, body: new TextEncoder().encode(text) });
    if (installed && u.pathname === '/robots.txt') return answer(200, 'text/plain', 'User-agent: *\nDisallow: /staff/\nSitemap: https://oliveandfig.example/sitemap.xml');
    if (installed && u.pathname === '/llms.txt') return answer(200, 'text/plain', '# Olive & Fig');
    if (installed && u.pathname === '/ai/') return answer(200, 'text/html', '<title>Olive & Fig: the facts</title><h1>Olive & Fig</h1>');
    const path = u.pathname === '/' ? '/index.html' : u.pathname;
    const hit = Object.keys(files).find((f) => f.endsWith(`/cafe${path}`) || f.endsWith(`/cafe${path}.html`));
    return hit ? answer(200, hit.endsWith('.html') ? 'text/html' : 'text/plain', files[hit]) : answer(404, 'text/html', 'Not found');
  },
  async saveZip(name, data) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/zip' }));
    a.download = name;
    a.click();
    installed = true;
    return true;
  },
  openLink: async (url) => void window.open(url, '_blank', 'noopener'),
  keySave: async () => true,
  keyExists: async () => false,
  keyDelete: async () => {},
  aiModels: async () => ({ data: [] }),
  askAi: async () => {
    throw 'The demo can’t contact an AI provider.';
  },
};
