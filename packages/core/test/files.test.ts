import { strFromU8, unzipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';
import { crawl, emptyFacts, extractFacts, generate, makeZip, parsePage, platformById, PLATFORMS, type Site } from '../src';
import { CAFE, cafe } from './helpers';

const other = platformById('other');
let site: Site;
beforeAll(async () => {
  site = await crawl(CAFE, { fetch: cafe().fetch, delayMs: 0 });
});
const make = (o = {}, p = other, f = extractFacts(site)) => generate(site, f, p, { date: '2026-01-02', ...o });
const file = (out: ReturnType<typeof make>, path: string) => out.files.find((f) => f.path === path)?.text ?? '';

describe('generated files', () => {
  it('makes a plain facts page with no styling or scripts', () => {
    const html = file(make(), 'ai/index.html');
    expect(html).not.toMatch(/<style|<script|stylesheet|font|class=|style=/i);
    expect(html).toContain('<link rel="canonical" href="https://oliveandfig.example/ai/">');
    expect(html).toContain('<link rel="alternate" type="text/markdown" href="https://oliveandfig.example/ai/index.md">');
  });
  it('says the same in HTML and Markdown', () => {
    const out = make();
    const html = parsePage(file(out, 'ai/index.html'), `${CAFE}ai/`).blocks.map((b) => b.text).join('\n');
    for (const s of ['Flat white', '$3.80', '12 Harbour Lane', 'Are dogs welcome?', 'Monday: Closed']) {
      expect(html).toContain(s);
      expect(file(out, 'ai/index.md')).toContain(s);
    }
  });
  it('follows the llms.txt order: title, summary, details, then link lists', () => {
    const t = file(make({ fullText: true }), 'llms.txt');
    expect(t).toMatch(/^# Olive & Fig\n\n> A neighbourhood café/);
    const heads = [...t.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(heads).toEqual(['Start here', 'Key pages', 'Optional']);
    expect(t).toMatch(/## Start here\n\n- \[Business facts\]\(https:\/\/oliveandfig\.example\/ai\/\)/);
    expect(t).toContain('llms-full.txt');
  });
  it('leaves out what is empty', () => {
    const out = make({}, other, { ...emptyFacts(), name: { value: 'X' } });
    expect(file(out, 'ai/index.md')).toBe('# X\n\nWebsite: https://oliveandfig.example/  \nLast updated: 2026-01-02\n');
    expect(file(out, 'llms.txt')).not.toMatch(/undefined|Phone|Key pages/);
  });
  it('escapes markup in facts', () => {
    const out = make({}, other, { ...emptyFacts(), name: { value: '<script>alert(1)</script> "A" & B' }, description: { value: '# not a heading [x](y)' } });
    expect(file(out, 'ai/index.html')).not.toContain('<script');
    expect(file(out, 'ai/index.md')).toContain('\\# not a heading \\[x\\](y)');
  });
  it('makes text copies only when asked, and never of private pages', () => {
    expect(make().files.map((f) => f.path)).toEqual(['ai/index.md', 'ai/index.html', 'llms.txt', 'robots.txt']);
    const full = make({ fullText: true });
    expect(full.files.map((f) => f.path)).toContain('ai/pages/menu.md');
    expect(file(full, 'llms-full.txt')).toContain('Two sisters opened');
    expect(JSON.stringify(full.files)).not.toMatch(/booking code|Staff only|cheap cafe/);
  });
  it('never writes a robots.txt it could not base on the current one', () => {
    const out = generate({ ...site, robots: { ...site.robots, state: 'unreadable', text: '' } }, emptyFacts(), other);
    expect(out.robotsDiff).toBeNull();
    expect(file(out, 'robots.txt')).toBe('');
    expect(out.robotsNote).toContain('wiped out');
  });
  it('warns before replacing an llms.txt the site already has', () => {
    expect(make().llmsNote).toBe('');
    const out = generate({ ...site, llms: { ...site.llms, state: 'found', text: '# Mine' } }, emptyFacts(), other);
    expect(strFromU8(unzipSync(makeZip(out, other, site.root))['READ-ME-FIRST.txt'])).toContain('already has an llms.txt');
  });
  it('never links to files a platform can’t host', () => {
    for (const p of PLATFORMS.filter((p) => !p.plainFiles)) {
      const out = make({ fullText: true, snippet: true }, p);
      expect(out.snippet).toBe('');
      expect(JSON.stringify(out.files.map((f) => f.text))).not.toMatch(/index\.md|llms-full/);
    }
    expect(file(make({}, platformById('shopify')), 'llms.txt')).toContain('https://oliveandfig.example/pages/ai)');
  });
  it('gives every platform steps and a zip with instructions', () => {
    for (const p of PLATFORMS) {
      const out = make({ snippet: true }, p);
      const zip = unzipSync(makeZip(out, p, site.root));
      expect(strFromU8(zip['READ-ME-FIRST.txt'])).toContain(p.name);
      expect('upload-to-your-site/robots.txt' in zip).toBe(p.ownRobots);
      expect('optional-head-snippet.txt' in zip).toBe(p.plainFiles);
      for (const s of p.steps(site.root)) if (s.file) expect(file(out, s.file), `${p.id}: ${s.file}`).not.toBe('');
    }
  });
});
