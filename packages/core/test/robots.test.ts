import { describe, expect, it } from 'vitest';
import { AI_BOTS, botAccess, diffLines, isAllowed, mergeRobots, pathMatches } from '../src';

const merge = (current: string, unblock: string[] = []) =>
  mergeRobots({ current, unblock, llmsUrl: 'https://a.example/llms.txt', factsUrl: 'https://a.example/ai/', sitemaps: ['https://a.example/sitemap.xml'] });
const blocked = (txt: string) => botAccess(txt).filter((b) => !b.allowed).map((b) => b.name);
const everyone = AI_BOTS.map((b) => b.name);

describe('reading robots.txt', () => {
  it('lets the longest rule win', () => {
    const t = 'User-agent: *\nDisallow: /shop\nAllow: /shop/open';
    expect(isAllowed(t, 'X', '/shop/a')).toBe(false);
    expect(isAllowed(t, 'X', '/shop/open/1')).toBe(true);
  });
  it('uses a crawler’s own group instead of *', () => {
    const t = 'User-agent: *\nDisallow: /\n\nUser-agent: gptbot/1.1\nDisallow: /x';
    expect(isAllowed(t, 'GPTBot', '/')).toBe(true);
    expect(isAllowed(t, 'ClaudeBot', '/')).toBe(false);
  });
  it('understands * and $', () => {
    expect(pathMatches('/*.pdf$', '/a/b.pdf')).toBe(true);
    expect(pathMatches('/*.pdf$', '/a/b.pdf?x')).toBe(false);
    expect(pathMatches('/a*b*c', '/a1b2c3')).toBe(true);
    expect(pathMatches('/$', '/about')).toBe(false);
  });
  it('stays fast on nasty patterns', () => {
    const start = Date.now();
    pathMatches(`/${'a*'.repeat(500)}b`, `/${'a'.repeat(5000)}`);
    expect(Date.now() - start).toBeLessThan(200);
  });
});

describe('merging robots.txt', () => {
  const real = `# Shop rules\r\nUser-agent: *\r\nDisallow: /admin/ # private\r\nCrawl-delay: 5\r\n\r\nUser-agent: BadBot\r\nDisallow: /\r\n\r\nSitemap: https://a.example/map.xml\r\n`;

  it('keeps every existing line, in order, with its line endings', () => {
    const out = merge(real);
    expect(out.startsWith(real.trimEnd())).toBe(true);
    expect(out.replace(/\r\n/g, '')).not.toContain('\n');
  });
  it('keeps private areas private for AI crawlers', () => {
    const out = merge(real);
    for (const bot of everyone) {
      expect(isAllowed(out, bot, '/')).toBe(true);
      expect(isAllowed(out, bot, '/admin/x')).toBe(false);
    }
    expect(isAllowed(out, 'BadBot', '/')).toBe(false);
  });
  it('keeps the Sitemap line, and adds one only if missing', () => {
    expect(merge(real).match(/^Sitemap:/gm)).toHaveLength(1);
    expect(merge('User-agent: *\nDisallow:')).toContain('Sitemap: https://a.example/sitemap.xml');
  });
  it('leaves blocks alone unless the person lifts them', () => {
    const t = 'User-agent: GPTBot\nDisallow: /';
    expect(blocked(merge(t))).toEqual(['GPTBot']);
    expect(blocked(merge(t, ['GPTBot']))).toEqual([]);
  });
  it('lifts one crawler out of a shared block without freeing the others', () => {
    const t = 'User-agent: Googlebot\nDisallow: /g\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /';
    const out = merge(t, ['GPTBot']);
    expect(isAllowed(out, 'GPTBot', '/')).toBe(true);
    expect(isAllowed(out, 'CCBot', '/')).toBe(false);
    expect(isAllowed(out, 'Googlebot', '/')).toBe(true);
  });
  it('does not let a lifted block fall onto the group above', () => {
    const out = merge('User-agent: Googlebot\nDisallow: /g\n\nUser-agent: GPTBot\nDisallow: /', ['GPTBot']);
    expect(isAllowed(out, 'Googlebot', '/')).toBe(true);
    expect(isAllowed(out, 'Googlebot', '/g')).toBe(false);
  });
  it('keeps other rules of a lifted block', () => {
    const out = merge('User-agent: ClaudeBot\nDisallow: /\nDisallow: /secret', ['ClaudeBot']);
    expect(isAllowed(out, 'ClaudeBot', '/')).toBe(true);
    expect(isAllowed(out, 'ClaudeBot', '/secret/1')).toBe(false);
  });
  it('keeps private areas private for a crawler let out of its own block', () => {
    const out = merge('User-agent: *\nDisallow: /staff/\n\nUser-agent: GPTBot\nDisallow: /', ['GPTBot']);
    expect(isAllowed(out, 'GPTBot', '/')).toBe(true);
    expect(isAllowed(out, 'GPTBot', '/staff/rota')).toBe(false);
  });
  it('can open a closed site to AI crawlers only', () => {
    const t = 'User-agent: *\nDisallow: /';
    expect(blocked(merge(t))).toEqual(everyone);
    const out = merge(t, everyone);
    expect(blocked(out)).toEqual([]);
    expect(isAllowed(out, 'SomeoneElse', '/')).toBe(false);
  });
  it('does not join a trailing group that has no rules', () => {
    const out = merge('User-agent: *\nDisallow: /a\n\nUser-agent: FriendBot');
    expect(isAllowed(out, 'FriendBot', '/a')).toBe(true);
    expect(isAllowed(out, 'GPTBot', '/a')).toBe(false);
  });
  it('changes nothing the second time', () => {
    for (const t of [real, '', 'User-agent: GPTBot\nDisallow: /']) {
      const once = merge(t, ['GPTBot']);
      expect(merge(once, ['GPTBot'])).toBe(once);
    }
  });
  it('makes a sensible file when there was none', () => {
    const out = merge('');
    expect(blocked(out)).toEqual([]);
    expect(out).toContain('https://a.example/llms.txt');
    expect(out).toContain('https://a.example/ai/');
  });
  it('shows a true before/after', () => {
    const d = diffLines(real, merge(real));
    expect(d.filter((l) => l.type === 'remove')).toEqual([]);
    expect(d.filter((l) => l.type !== 'add').map((l) => l.text)).toEqual(real.trimEnd().split('\r\n'));
    expect(diffLines('a\nb\nc', 'a\nx\nc')).toEqual([
      { type: 'same', text: 'a' }, { type: 'remove', text: 'b' }, { type: 'add', text: 'x' }, { type: 'same', text: 'c' },
    ]);
  });
});
