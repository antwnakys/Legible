import { describe, expect, it } from 'vitest';
import { crawl, parsePage, parseSitemap, parseSiteInput } from '../src';
import { CAFE, cafe, fakeSite, plumber } from './helpers';

const paths = (site: { pages: { url: string }[] }) => site.pages.map((p) => new URL(p.url).pathname);

describe('crawl', () => {
  it('reads robots.txt before anything else, then the sitemap', async () => {
    const { fetch, asked } = cafe();
    await crawl('oliveandfig.example', { fetch, delayMs: 0 });
    expect(asked[0]).toBe(`${CAFE}robots.txt`);
    expect(asked[2]).toBe(`${CAFE}sitemap.xml`);
  });

  it('never opens a page that robots.txt disallows', async () => {
    const { fetch, asked } = cafe();
    const site = await crawl(CAFE, { fetch, delayMs: 0 });
    expect(asked.join()).not.toContain('/staff/');
    expect(site.notes.join()).toContain('1 page was skipped');
  });

  it('puts useful pages first when there is a limit', async () => {
    const site = await crawl(CAFE, { fetch: cafe().fetch, delayMs: 0, limit: 4 });
    expect(paths(site)).toEqual(['/', '/about', '/menu', '/contact']);
    expect(site.notes.join()).toContain('limit of 4 pages');
  });

  it('follows internal links when there is no sitemap, and skips admin, files and other sites', async () => {
    const { fetch, asked } = plumber();
    const site = await crawl('https://brightpipe.example', { fetch, delayMs: 0 });
    expect(paths(site)).toEqual(['/', '/contact/', '/blog/2024/how-we-saved-500']);
    expect(asked.join()).not.toMatch(/wp-admin|brochure|elsewhere/);
    expect(site.sitemaps).toEqual([]);
  });

  it('stops completely if robots.txt keeps this app out', async () => {
    const { fetch, asked } = cafe({ '/robots.txt': { body: 'User-agent: Legible\nDisallow: /', type: 'text/plain' } });
    await expect(crawl(CAFE, { fetch, delayMs: 0 })).rejects.toThrow(/robots.txt asks/);
    expect(asked).toHaveLength(1);
  });

  it('follows a redirect to www and checks robots.txt there', async () => {
    const { fetch, asked } = fakeSite('cafe', 'www.oliveandfig.example', {
      'https://oliveandfig.example/robots.txt': { status: 404 },
      'https://oliveandfig.example/': { redirect: 'https://www.oliveandfig.example/' },
    });
    const site = await crawl('oliveandfig.example', { fetch, delayMs: 0, limit: 3 });
    expect(site.root).toBe('https://www.oliveandfig.example/');
    expect(asked).toContain('https://www.oliveandfig.example/robots.txt');
    expect(new Set(site.pages.map((p) => new URL(p.url).host))).toEqual(new Set(['www.oliveandfig.example']));
  });

  it('falls back to http only when no scheme was typed', async () => {
    const { fetch } = cafe();
    const httpOnly = async (url: string) => {
      if (url.startsWith('https:')) throw new Error('refused');
      return fetch(url);
    };
    expect((await crawl('oliveandfig.example', { fetch: httpOnly, delayMs: 0, limit: 1 })).root).toBe('http://oliveandfig.example/');
    await expect(crawl(CAFE, { fetch: httpOnly, delayMs: 0 })).rejects.toThrow(/couldn’t reach/);
  });

  it('treats a web page served as llms.txt as missing, and a broken robots.txt as unreadable', async () => {
    const site = await crawl(CAFE, {
      fetch: cafe({ '/llms.txt': { body: '<!doctype html><p>Home</p>' }, '/robots.txt': { status: 500 } }).fetch,
      delayMs: 0,
      limit: 1,
    });
    expect(site.llms.state).toBe('missing');
    expect(site.robots.state).toBe('unreadable');
  });

  it('never contacts another domain, even for a sitemap', async () => {
    const { fetch, asked } = cafe({ '/robots.txt': { type: 'text/plain', body: 'Sitemap: https://cdn.elsewhere.example/map.xml' } });
    const site = await crawl(CAFE, { fetch, delayMs: 0 });
    expect(asked.filter((u) => !u.startsWith(CAFE))).toEqual([]);
    expect(site.sitemaps).toEqual(['https://cdn.elsewhere.example/map.xml']);
  });

  it('is not fooled by sites that answer every address with the home page', async () => {
    const home = { body: '<title>Home</title><p>Hi</p>' };
    const find = async (ai: object) => (await crawl(CAFE, { fetch: cafe({ '/': home, '/ai/': ai }).fetch, delayMs: 0, limit: 1 })).factsPage.state;
    expect(await find(home)).toBe('missing');
    expect(await find({ body: '<title>Olive: the facts</title><p>Hi</p>' })).toBe('found');
  });

  it('keeps the pages read so far when stopped', async () => {
    const stop = new AbortController();
    const site = await crawl(CAFE, { fetch: cafe().fetch, delayMs: 0, signal: stop.signal, onProgress: (p) => p.read === 3 && stop.abort() });
    expect(site.pages).toHaveLength(2);
    expect(site.notes.join()).toContain('You stopped');
  });

  it('explains a firewall in plain words', async () => {
    await expect(crawl(CAFE, { fetch: cafe({ '/': { status: 403 } }).fetch, delayMs: 0 })).rejects.toThrow(/refused to let the app in/);
  });

  it('stays inside the project folder on GitHub Pages', async () => {
    const page = { body: '<title>Hi</title><p>Hello</p><a href="/other/">Other</a><a href="/shop/about">About</a>' };
    const { fetch, asked } = fakeSite('none', 'ann.github.io', { '/shop/': page, '/shop/about': page });
    const site = await crawl('https://ann.github.io/shop/', { fetch, delayMs: 0 });
    expect(site.root).toBe('https://ann.github.io/shop/');
    expect(paths(site)).toEqual(['/shop/', '/shop/about']);
    expect(asked).not.toContain('https://ann.github.io/other/');
  });

  it('reads old pages in their own encoding', async () => {
    const body = new Uint8Array([...new TextEncoder().encode('<meta charset="windows-1253"><title>'), 0xca, 0xe1, 0xf6, 0xdd, ...new TextEncoder().encode('</title>')]);
    const site = await crawl(CAFE, { fetch: cafe({ '/': { body } }).fetch, delayMs: 0, limit: 1 });
    expect(site.pages[0].title).toBe('Καφέ');
  });
});

describe('reading pages', () => {
  it('survives hostile nesting', () => {
    const start = Date.now();
    const page = parsePage(`<p>Hello</p>${'<div>'.repeat(200_000)}deep`, CAFE);
    expect(page.blocks[0].text).toBe('Hello');
    expect(Date.now() - start).toBeLessThan(3000);
  });
  it('keeps links in the text copy, and separates links that only styling spaces out', () => {
    const page = parsePage('<title>T</title><body><p>See <a href="/a">our menu</a>.</p><p><a href="/x">One</a><a href="/y">Two</a></p>', CAFE);
    expect(page.markdown).toBe('See [our menu](https://oliveandfig.example/a).\n\n[One](https://oliveandfig.example/x) [Two](https://oliveandfig.example/y)');
    expect(page.blocks[1].text).toBe('One Two');
  });
});

describe('addresses and sitemaps', () => {
  it.each(['mycafe.com', 'HTTP://mycafe.com/x#y', ' mycafe.gr '])('accepts %s', (s) => expect(parseSiteInput(s).url.hostname).toMatch(/^mycafe\./));
  it.each(['', 'my cafe', 'mailto:a@b.com', 'mycafe', 'javascript:alert(1)', 'file:///etc/passwd', 'https://a:b@c.com'])('refuses "%s"', (s) =>
    expect(() => parseSiteInput(s)).toThrow(),
  );
  it('reads sitemap indexes, CDATA and entities', () => {
    expect(parseSitemap('<sitemapindex><sitemap><loc> https://a.example/1.xml </loc></sitemap></sitemapindex>').sitemaps).toEqual(['https://a.example/1.xml']);
    expect(parseSitemap('<urlset><url><loc><![CDATA[https://a.example/?a=1&amp;b=2]]></loc></url></urlset>').pages).toEqual(['https://a.example/?a=1&b=2']);
  });
});
