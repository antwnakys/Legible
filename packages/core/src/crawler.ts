import { parsePage } from './html';
import { crawlDelay, isAllowed, sitemapLines } from './robots';
import { decode } from './text';
import { LegibleError, type Fetcher, type FetchResult, type Page, type Site, type TextFile } from './types';
import { looksLikePage, pageKey, pageRank, parseSiteInput, sameSite, siteRoot } from './urls';

/** How this app names itself to websites, and the name to use in robots.txt to keep it out. */
export const AGENT = 'Legible';

export interface CrawlOptions {
  fetch: Fetcher;
  /** Most pages to read. */
  limit?: number;
  /** Pause between requests, in milliseconds. */
  delayMs?: number;
  signal?: AbortSignal;
  onProgress?: (p: { read: number; total: number; url: string }) => void;
}

const MAX_SITEMAPS = 12;
const isHtml = (r: FetchResult) => /html/i.test(r.headers['content-type'] ?? '') || (!r.headers['content-type'] && /<html|<!doctype html/i.test(decode(r.body.subarray(0, 500))));

/** A plain-text file at a known address. Many sites answer every address with a web page: that counts as missing. */
async function textFile(fetch: Fetcher, url: string, signal?: AbortSignal): Promise<TextFile> {
  let r: FetchResult;
  try {
    r = await fetch(url, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    return { state: 'unreadable', url, text: '' };
  }
  if (r.status === 404 || r.status === 410) return { state: 'missing', url, text: '' };
  if (r.status !== 200) return { state: 'unreadable', url, text: '' };
  const text = decode(r.body, r.headers['content-type']);
  if (/^\s*(<!doctype|<html|<head|<body|<\?php)/i.test(text)) return { state: 'missing', url, text: '' };
  return { state: 'found', url, text };
}

/** Sites that answer every address with their home page don't have a facts page. */
async function findFactsPage(fetch: Fetcher, root: string, homeTitle: string): Promise<TextFile> {
  const url = `${root}ai/`;
  const none: TextFile = { state: 'missing', url, text: '' };
  try {
    const r = await fetch(url);
    if (r.status !== 200 || !isHtml(r) || pageKey(r.url) !== pageKey(url)) return none;
    const text = decode(r.body, r.headers['content-type']);
    return parsePage(text, url).title === homeTitle ? none : { state: 'found', url, text };
  } catch {
    return none;
  }
}

const unescapeXml = (s: string) =>
  s.replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();

export function parseSitemap(xml: string): { pages: string[]; sitemaps: string[] } {
  const locs = [...xml.matchAll(/<(?:\w+:)?loc>\s*([^\s][\s\S]*?)\s*<\/(?:\w+:)?loc>/gi)].map((m) => unescapeXml(m[1]));
  return /<(?:\w+:)?sitemapindex[\s>]/i.test(xml) ? { pages: [], sitemaps: locs } : { pages: locs, sitemaps: [] };
}

const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (ms <= 0 || signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done);
  });

/** Read a website: robots.txt, then the sitemap, then internal links. One request at a time. */
export async function crawl(input: string, options: CrawlOptions): Promise<Site> {
  const { fetch, signal, onProgress } = options;
  const limit = Math.max(1, Math.floor(options.limit ?? 50));
  const notes: string[] = [];
  const { url: typed, schemeGiven } = parseSiteInput(input);

  let start = typed;
  let robots = await textFile(fetch, new URL('/robots.txt', start).href, signal);
  if (robots.state === 'unreadable' && !schemeGiven) {
    // Some small sites still have no secure address.
    const plain = new URL(start.href.replace(/^https:/, 'http:'));
    const retry = await textFile(fetch, new URL('/robots.txt', plain).href, signal);
    if (retry.state !== 'unreadable') [start, robots] = [plain, retry];
  }

  const open = async (url: string): Promise<FetchResult | null> => {
    try {
      return await fetch(url, signal);
    } catch (e) {
      if (signal?.aborted) throw e;
      return null;
    }
  };
  const mayRead = (url: string) => {
    const u = new URL(url);
    return isAllowed(robots.text, AGENT, u.pathname + u.search);
  };
  const BLOCKED = 'This site’s robots.txt asks apps like this one not to read it, so we stopped. If it’s your site, you can allow “Legible” there and try again.';

  if (!mayRead(start.href)) throw new LegibleError(BLOCKED);
  let first = await open(start.href);
  if (!first) throw new LegibleError('We couldn’t reach that website. Check the address and your internet connection, then try again.');
  let landed = new URL(first.url);
  if (landed.origin !== start.origin) {
    robots = await textFile(fetch, new URL('/robots.txt', landed).href, signal);
    if (!mayRead(landed.href)) throw new LegibleError(BLOCKED);
    if (!sameSite(landed, start)) notes.push(`${start.hostname} sends visitors to ${landed.hostname}, so we read that site.`);
  }
  if (first.status === 401 || first.status === 403 || first.status === 429) {
    throw new LegibleError(`The website refused to let the app in (code ${first.status}). A firewall or password may be blocking it, and it may be blocking AI tools too. Ask whoever runs the site.`);
  }
  if (first.status >= 400) throw new LegibleError(`The website answered with an error (code ${first.status}). Check the address and try again.`);
  if (!isHtml(first)) throw new LegibleError('That address isn’t a web page. Try the address of your home page.');

  const root = siteRoot(landed);
  const origin = landed.origin;
  const inScope = (u: URL) => sameSite(u, landed) && (u.origin + u.pathname + '/').startsWith(u.origin + new URL(root).pathname);
  const wait = Math.max(options.delayMs ?? 300, Math.min(crawlDelay(robots.text, AGENT), 10) * 1000);

  // Sitemaps: the ones named in robots.txt, or the usual addresses.
  const listed = sitemapLines(robots.text).flatMap((s) => {
    try {
      return [new URL(s, origin).href];
    } catch {
      return [];
    }
  });
  const queueMaps = listed.length ? [...listed] : ['sitemap.xml', 'sitemap_index.xml', 'wp-sitemap.xml'].map((f) => root + f);
  const sitemaps: string[] = [];
  const fromSitemap: string[] = [];
  const seenMaps = new Set<string>();
  while (queueMaps.length && seenMaps.size < MAX_SITEMAPS && !signal?.aborted) {
    const map = queueMaps.shift()!;
    if (seenMaps.has(map) || !/^https?:/.test(map)) continue;
    seenMaps.add(map);
    // Listed, but compressed or kept on another domain. It counts as a sitemap, but we don't open it:
    // Legible only contacts the person's own website.
    if (/\.gz$/i.test(new URL(map).pathname) || !sameSite(new URL(map), landed)) {
      sitemaps.push(map);
      continue;
    }
    await pause(wait, signal);
    const file = await textFile(fetch, map, signal);
    if (file.state !== 'found' || !/<(\w+:)?(urlset|sitemapindex)[\s>]/i.test(file.text)) continue;
    const parsed = parseSitemap(file.text);
    sitemaps.push(map);
    fromSitemap.push(...parsed.pages);
    queueMaps.push(...parsed.sitemaps);
    if (!listed.length && !parsed.sitemaps.length) break; // found at a usual address: don't guess further
  }

  const queued = new Map<string, string>();
  const done = new Set<string>();
  let refused = 0;
  const add = (href: string, trusted: boolean) => {
    let u: URL;
    try {
      u = new URL(href, origin);
    } catch {
      return;
    }
    u.hash = '';
    if (!inScope(u) || !looksLikePage(u) || (u.search && !trusted)) return;
    // Stay on the exact address the site itself uses, with or without www.
    u.protocol = landed.protocol;
    u.host = landed.host;
    const key = pageKey(u.href);
    if (done.has(key) || queued.has(key)) return;
    if (!mayRead(u.href)) {
      done.add(key);
      refused++;
      return;
    }
    queued.set(key, u.href);
  };

  const pages: Page[] = [];
  const accept = (r: FetchResult, isFirst: boolean) => {
    const page = parsePage(decode(r.body, r.headers['content-type']), r.url.replace(/#.*$/, ''), isFirst);
    pages.push(page);
    if (!page.nofollow) page.links.forEach((l) => add(l.url, false));
  };

  done.add(pageKey(landed.href));
  onProgress?.({ read: 1, total: 1, url: landed.href });
  const headers = first.headers;
  accept(first, true);
  first = null;
  add(root, true);
  fromSitemap.forEach((u) => add(u, true));

  let failures = 0;
  let attempts = 1;
  while (queued.size && pages.length < limit && attempts < limit * 2 && !signal?.aborted) {
    const [key, url] = [...queued].reduce((best, next) => (pageRank(next[1], root) < pageRank(best[1], root) ? next : best));
    queued.delete(key);
    done.add(key);
    attempts++;
    onProgress?.({ read: pages.length + 1, total: Math.min(limit, pages.length + queued.size + 1), url });
    await pause(wait, signal);
    if (signal?.aborted) break;
    let r: FetchResult | null;
    try {
      r = await open(url);
    } catch {
      break; // stopped by the person: keep what we have
    }
    if (r?.status === 429 || r?.status === 503) {
      notes.push('The website asked us to slow down, so we stopped early.');
      break;
    }
    if (!r || r.status >= 400) {
      failures++;
      continue;
    }
    const finalUrl = new URL(r.url);
    const finalKey = pageKey(r.url);
    if (!isHtml(r) || !inScope(finalUrl) || !mayRead(r.url) || (finalKey !== key && done.has(finalKey))) continue;
    done.add(finalKey);
    queued.delete(finalKey);
    accept(r, false);
  }

  if (signal?.aborted) notes.push(`You stopped the reading after ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}.`);
  else if (queued.size && pages.length >= limit) notes.push(`We stopped at your limit of ${limit} pages. The site has more.`);
  if (failures) notes.push(`${failures} ${failures === 1 ? 'page' : 'pages'} couldn’t be opened.`);
  if (refused) notes.push(`${refused} ${refused === 1 ? 'page was' : 'pages were'} skipped because robots.txt asks for that.`);

  // After Stop, the small files are still worth a quick look, so they don't get the signal.
  const llms = await textFile(fetch, `${root}llms.txt`);
  const factsPage = await findFactsPage(fetch, root, pages[0].title);
  return { root, origin, pages, headers, robots, llms, factsPage, sitemaps, notes };
}
