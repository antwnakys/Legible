import { botAccess, type BotAccess } from './robots';
import { detectPlatform, type Platform } from './platforms';
import type { Site, Status } from './types';

export type CheckId = 'crawlers' | 'text' | 'facts' | 'llms' | 'sitemap' | 'schema' | 'firewall';

export interface Check {
  id: CheckId;
  status: Status;
  title: string;
  /** What we found on this site. */
  found: string;
  /** Why it matters, without promises. */
  why: string;
}

export interface Health {
  checks: Check[];
  bots: BotAccess[];
  /** False when robots.txt couldn't be read: then we know nothing about blocks. */
  botsKnown: boolean;
  platform: Platform;
  /** "3 good, 2 to improve, 1 problem" */
  summary: string;
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function schemaTypes(site: Site): string[] {
  return [...new Set(site.pages.flatMap((p) => p.jsonLd.flatMap((o) => [o['@type']].flat().map(String))))];
}

export function healthCheck(site: Site): Health {
  const platform = detectPlatform(site);
  const bots = botAccess(site.robots.text);
  const checks: Check[] = [];

  const blocked = bots.filter((b) => !b.allowed);
  const blockedAnswers = blocked.filter((b) => b.use === 'answers');
  const why = 'robots.txt is a file that tells crawlers what they may read. A blocked AI tool can’t use your site as a source.';
  if (site.robots.state === 'unreadable') {
    checks.push({ id: 'crawlers', status: 'warn', title: 'AI crawlers', found: 'We couldn’t open your robots.txt, so we can’t tell who is blocked. Crawlers may have the same trouble.', why });
  } else if (blocked.length) {
    checks.push({
      id: 'crawlers',
      status: blockedAnswers.length ? 'bad' : 'warn',
      title: 'AI crawlers',
      found: blockedAnswers.length
        ? `Blocked: ${list(blocked.map((b) => b.name))}.`
        : `${list(blocked.map((b) => b.name))} ${blocked.length === 1 ? 'is' : 'are'} blocked. ${blocked.length === 1 ? 'It’s' : 'They’re'} used for training, and some owners block that on purpose. Your choice.`,
      why,
    });
  } else {
    checks.push({ id: 'crawlers', status: 'good', title: 'AI crawlers', found: site.robots.state === 'found' ? 'Your robots.txt lets all of them in.' : 'You have no robots.txt, which means nobody is blocked.', why });
  }

  const empty = site.pages.filter((p) => p.needsJavaScript);
  checks.push({
    id: 'text',
    status: !empty.length ? 'good' : empty.length * 2 >= site.pages.length || site.pages[0]?.needsJavaScript ? 'bad' : 'warn',
    title: 'Text without JavaScript',
    found: !empty.length
      ? 'Your text is there as soon as the page loads.'
      : `${empty.length} of ${site.pages.length} ${site.pages.length === 1 ? 'page' : 'pages'} looked almost empty until JavaScript runs.`,
    why: 'Many AI crawlers don’t run JavaScript. If your text only appears that way, they see a blank page.',
  });

  // Shopify can only offer /pages/ai, so a page we read there counts too.
  const factsPage = site.factsPage.state === 'found' || site.pages.some((p) => /\/pages\/ai\/?$/.test(new URL(p.url).pathname));
  checks.push({
    id: 'facts',
    status: factsPage ? 'good' : 'warn',
    title: 'A plain page of facts',
    found: factsPage ? 'You have one.' : 'You don’t have one yet. Legible will make it.',
    why: 'One simple page with your services, prices and hours is easy for any tool, or person, to read correctly.',
  });
  checks.push({
    id: 'llms',
    status: site.llms.state === 'found' ? 'good' : 'warn',
    title: 'llms.txt',
    found: site.llms.state === 'found' ? 'You have one.' : site.llms.state === 'missing' ? 'You don’t have one yet. Legible will make it.' : 'We couldn’t check: your site gave an error.',
    why: 'A short guide to your site for AI tools. It’s a newer idea and not every tool reads it, but it costs nothing.',
  });
  checks.push({
    id: 'sitemap',
    status: site.sitemaps.length ? 'good' : 'warn',
    title: 'Sitemap',
    found: site.sitemaps.length ? 'You have one.' : 'We couldn’t find one. Most website platforms can make it for you: look in the SEO settings.',
    why: 'A list of your pages, so crawlers don’t miss any.',
  });
  const types = schemaTypes(site);
  const structured = types.length > 0 || site.pages.some((p) => p.otherStructuredData);
  checks.push({
    id: 'schema',
    status: structured ? 'good' : 'warn',
    title: 'Structured data',
    found: structured ? `Found${types.length ? `: ${types.slice(0, 5).join(', ')}` : ''}.` : 'None found. Many SEO plugins and website builders can add it for you.',
    why: 'Labels in the page code (schema.org) that say “this is the phone number” or “these are the opening hours”.',
  });
  const guard = /cloudflare/i.test(site.headers.server ?? '') ? 'Cloudflare' : /sucuri/i.test(site.headers.server ?? '') || 'x-sucuri-id' in site.headers ? 'Sucuri' : '';
  if (guard) {
    checks.push({
      id: 'firewall',
      status: 'info',
      title: `Your site is behind ${guard}`,
      found: `${guard} can block AI crawlers in its own settings, and we can’t see that from here. Check there for a “block AI bots” option.`,
      why: 'A block there overrules anything robots.txt says.',
    });
  }

  const n = (s: Status) => checks.filter((c) => c.status === s).length;
  const parts = [`${n('good')} good`];
  if (n('warn')) parts.push(`${n('warn')} to improve`);
  if (n('bad')) parts.push(`${n('bad')} ${n('bad') === 1 ? 'problem' : 'problems'}`);
  return { checks, bots, botsKnown: site.robots.state !== 'unreadable', platform, summary: parts.join(', ') };
}
