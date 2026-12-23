import { AI_BOTS, type AiBot } from './bots';

interface Line {
  raw: string;
  key: string;
  value: string;
}
interface Group {
  /** Line numbers of the User-agent lines, with their tokens. */
  agents: { line: number; token: string }[];
  /** Line numbers of allow / disallow / crawl-delay and similar lines. */
  rules: number[];
}
interface Rule {
  allow: boolean;
  path: string;
}

function parseLine(raw: string): Line {
  const m = /^\s*([A-Za-z-]+)\s*:\s*(.*)$/.exec(raw.replace(/#.*$/, '').replace(/^\uFEFF/, ''));
  return m ? { raw, key: m[1].toLowerCase(), value: m[2].trim() } : { raw, key: '', value: '' };
}

const token = (agent: string) => (agent.trim() === '*' ? '*' : (/^[A-Za-z_-]+/.exec(agent.trim())?.[0] ?? agent.trim()).toLowerCase());

function parse(text: string): { lines: Line[]; groups: Group[] } {
  const lines = text.split(/\r\n|\r|\n/).map(parseLine);
  const groups: Group[] = [];
  let current: Group | null = null;
  lines.forEach((l, i) => {
    if (l.key === 'user-agent') {
      if (!current || current.rules.length) groups.push((current = { agents: [], rules: [] }));
      current.agents.push({ line: i, token: token(l.value) });
    } else if (current && l.key && l.key !== 'sitemap') {
      current.rules.push(i);
    }
  });
  return { lines, groups };
}

/** robots.txt patterns: * is any text, $ at the end anchors. Linear time, whatever the pattern. */
export function pathMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    if (anchored && i === parts.length - 1) return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    const found = path.indexOf(parts[i], at);
    if (found < 0) return false;
    at = found + parts[i].length;
  }
  return !anchored || at === path.length;
}

const normalise = (p: string) => {
  try {
    return encodeURI(decodeURI(p));
  } catch {
    return p;
  }
};

function groupsFor(groups: Group[], agent: string): Group[] {
  const own = groups.filter((g) => g.agents.some((a) => a.token === agent.toLowerCase()));
  return own.length ? own : groups.filter((g) => g.agents.some((a) => a.token === '*'));
}

function rulesOf(lines: Line[], groups: Group[]): Rule[] {
  return groups.flatMap((g) =>
    g.rules
      .map((i) => lines[i])
      .filter((l) => (l.key === 'allow' || l.key === 'disallow') && l.value)
      .map((l) => ({ allow: l.key === 'allow', path: normalise(l.value) })),
  );
}

function allowed(rules: Rule[], path: string): boolean {
  let best: Rule | null = null;
  for (const r of rules) {
    if (!pathMatches(r.path, normalise(path))) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

/** Would this robots.txt let `agent` read `path`? Longest rule wins, as in RFC 9309. */
export function isAllowed(robotsTxt: string, agent: string, path: string): boolean {
  const { lines, groups } = parse(robotsTxt);
  return allowed(rulesOf(lines, groupsFor(groups, agent)), path);
}

export function crawlDelay(robotsTxt: string, agent: string): number {
  const { lines, groups } = parse(robotsTxt);
  for (const g of groupsFor(groups, agent)) {
    for (const i of g.rules) {
      if (lines[i].key === 'crawl-delay') return Math.max(0, Number.parseFloat(lines[i].value) || 0);
    }
  }
  return 0;
}

export const sitemapLines = (robotsTxt: string): string[] =>
  parse(robotsTxt).lines.filter((l) => l.key === 'sitemap' && l.value).map((l) => l.value);

export interface BotAccess extends AiBot {
  allowed: boolean;
  /** Blocked by a rule that names this bot, rather than by "User-agent: *". */
  namedRule: boolean;
}

export function botAccess(robotsTxt: string): BotAccess[] {
  const { lines, groups } = parse(robotsTxt);
  return AI_BOTS.map((bot) => ({
    ...bot,
    allowed: allowed(rulesOf(lines, groupsFor(groups, bot.name)), '/'),
    namedRule: groups.some((g) => g.agents.some((a) => a.token === bot.name.toLowerCase())),
  }));
}

export interface MergeOptions {
  /** Current file, or '' if the site has none. */
  current: string;
  /** Blocked crawlers the person has chosen to let in. All others stay blocked. */
  unblock: string[];
  llmsUrl: string;
  factsUrl: string;
  /** Added only when the current file has no Sitemap line. */
  sitemaps: string[];
}

const START = '# --- Added by Legible: AI crawlers may read the public pages ---';
const END = '# --- End of Legible section ---';

/**
 * Add AI crawlers to a robots.txt without disturbing it.
 *
 * - Every existing line stays, in order. A line is only ever commented out when it is
 *   part of a block the person chose to lift, and the comment says so.
 * - Private areas stay private: a crawler that gets its own group stops reading the
 *   "User-agent: *" group, so that group's rules are copied into the new one.
 */
export function mergeRobots(o: MergeOptions): string {
  const eol = /\r\n/.test(o.current) ? '\r\n' : '\n';
  const { lines, groups } = parse(o.current);
  const output = lines.map((l) => l.raw);
  const unblock = new Set(o.unblock.map((n) => n.toLowerCase()));
  const commented = new Set<number>();

  // Crawlers whose resulting rules are identical share one group.
  const added = new Map<string, string[]>();
  for (const bot of botAccess(o.current)) {
    const name = bot.name.toLowerCase();
    if (!bot.allowed && !unblock.has(name)) continue; // the person's block stands
    if (bot.allowed && bot.namedRule) continue; // already has its own working rules

    const source = groupsFor(groups, bot.name);
    // A crawler let out of its own block must still respect what everyone else is asked to avoid.
    const everyone = bot.namedRule ? groups.filter((g) => g.agents.some((a) => a.token === '*')) : [];
    const keep = [...new Set([...source, ...everyone])]
      .flatMap((g) => g.rules)
      .filter((i) => !(lines[i].key === 'disallow' && lines[i].value && pathMatches(normalise(lines[i].value), '/')))
      .filter((i) => lines[i].value && !(lines[i].key === 'allow' && lines[i].value === '/'))
      .map((i) => `${lines[i].raw.replace(/#.*$/, '').trim()}`);
    const rules = [...new Set(keep), 'Allow: /'].join(eol);
    added.set(rules, [...(added.get(rules) ?? []), bot.name]);

    if (bot.namedRule) for (const g of source) for (const a of g.agents) if (a.token === name) commented.add(a.line);
  }

  // If a group lost all its crawlers, its rules must go too, or they would attach to the group above.
  for (const g of groups) {
    if (g.agents.every((a) => commented.has(a.line))) g.rules.forEach((i) => commented.add(i));
  }
  for (const i of commented) output[i] = `# ${output[i]}  (switched off with Legible, to let this crawler in)`;

  while (output.length && !output[output.length - 1].trim()) output.pop();
  const last = groups[groups.length - 1];
  // A group with no rules means "allowed everywhere"; say so, or our group would merge into it.
  if (added.size && last && !last.rules.length) output.push('Disallow:');

  const extra: string[] = [];
  if (added.size) {
    extra.push(START);
    for (const [rules, names] of added) extra.push(...names.map((n) => `User-agent: ${n}`), rules, '');
    extra[extra.length - 1] = END;
  }
  const pointers: string[] = [];
  if (!o.current.includes(o.llmsUrl)) pointers.push(`# Summary for AI tools: ${o.llmsUrl}`);
  if (!o.current.includes(o.factsUrl)) pointers.push(`# Business facts: ${o.factsUrl}`);
  const sitemaps = sitemapLines(o.current).length ? [] : o.sitemaps.map((s) => `Sitemap: ${s}`);

  const sections = [output.join(eol), extra.join(eol), pointers.join(eol), sitemaps.join(eol)].filter(Boolean);
  return sections.join(eol + eol) + eol;
}

export interface DiffLine {
  type: 'same' | 'add' | 'remove';
  text: string;
}

/** Line diff for the before/after view. */
export function diffLines(before: string, after: string): DiffLine[] {
  const split = (s: string) => (s ? s.replace(/(\r\n|\n)$/, '').split(/\r\n|\n/) : []);
  const a = split(before);
  const b = split(after);
  const n = Math.min(a.length, 3000);
  const m = Math.min(b.length, 3000);
  const width = m + 1;
  const t = new Uint16Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      t[i * width + j] = a[i] === b[j] ? t[(i + 1) * width + j + 1] + 1 : Math.max(t[(i + 1) * width + j], t[i * width + j + 1]);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] });
      i++;
      j++;
    }
    else if (i < a.length && (j >= b.length || i >= n || t[(i + 1) * width + j] >= t[i * width + j + 1])) out.push({ type: 'remove', text: a[i++] });
    else out.push({ type: 'add', text: b[j++] });
  }
  return out;
}
