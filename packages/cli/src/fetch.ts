import type { Fetcher } from '@legible/core';

export const USER_AGENT = 'Legible/0.1 (+https://github.com/antwnakys/Legible)';
const MAX_BYTES = 5 * 1024 * 1024;

export const nodeFetch: Fetcher = async (url, signal) => {
  const timeout = AbortSignal.timeout(20_000);
  const r = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (r.body) {
    for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= MAX_BYTES) break;
    }
  }
  return { url: r.url, status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.concat(chunks).subarray(0, MAX_BYTES) };
};
