import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import {
  AI_BOTS, crawl, emptyFacts, extractFacts, generate, healthCheck, installText, LegibleError, makeZip, PLATFORMS, platformById, ROW_FIELDS,
  TEXT_FIELDS, type Facts, type Fetcher,
} from '@legible/core';

const HELP = `legible-ai: make a website easy for AI tools to read

Usage
  npx legible-ai <website> [options]

It reads the site (never changes it), prints a health check, and writes the files
to ./legible-files. Open facts.json there, correct it, then run again with --facts.

Options
  --check              Health check only, write nothing
  --out <folder>       Where to write the files      (default: legible-files)
  --facts <file>       Use this facts file instead of reading the facts from the site
  --pages <number>     Most pages to read            (default: 50)
  --platform <id>      ${PLATFORMS.map((p) => p.id).slice(0, 5).join(', ')},
                       ${PLATFORMS.map((p) => p.id).slice(5).join(', ')}
  --unblock <names>    Let in crawlers your robots.txt blocks now: a comma-separated list, or "all"
  --full               Also write llms-full.txt and a text copy of each page
  --snippet            Also write the optional <head> snippet
  --zip                Write one zip instead of separate files
  --json               Print the health check as JSON
  --help, --version
`;

const VERSION = '0.1.0';
export interface Io {
  fetch: Fetcher;
  out: (s: string) => void;
  err: (s: string) => void;
  delayMs?: number;
}

/** Read a facts file the person may have edited by hand. */
export function readFacts(json: string): Facts {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    throw new LegibleError('The facts file isn’t valid JSON.');
  }
  const facts = emptyFacts();
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  for (const { key } of TEXT_FIELDS) {
    const v = data?.[key] as { value?: unknown } | string | undefined;
    facts[key] = { value: str(typeof v === 'object' ? v?.value : v) };
  }
  for (const { key } of ROW_FIELDS) {
    const v = data?.[key];
    if (Array.isArray(v)) facts[key] = v.map((r) => ({ title: str(r?.title), detail: str(r?.detail) }));
  }
  return facts;
}

export async function run(argv: string[], io: Io): Promise<number> {
  let args;
  try {
    args = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        check: { type: 'boolean' }, out: { type: 'string', default: 'legible-files' }, facts: { type: 'string' }, pages: { type: 'string', default: '50' },
        platform: { type: 'string' }, unblock: { type: 'string' }, full: { type: 'boolean' }, snippet: { type: 'boolean' }, zip: { type: 'boolean' },
        json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (e) {
    io.err(`${(e as Error).message}\nTry --help`);
    return 2;
  }
  const { values: o, positionals } = args;
  if (o.version) return io.out(VERSION), 0;
  if (o.help || !positionals.length) return io.out(HELP), o.help ? 0 : 2;

  const limit = Number(o.pages);
  if (!Number.isInteger(limit) || limit < 1) return io.err('--pages needs a whole number, 1 or more'), 2;
  if (o.platform && !PLATFORMS.some((p) => p.id === o.platform)) return io.err(`Unknown platform. Choose one of: ${PLATFORMS.map((p) => p.id).join(', ')}`), 2;
  const names = new Map(AI_BOTS.map((b) => [b.name.toLowerCase(), b.name]));
  const wanted = (o.unblock ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const unknown = wanted.filter((n) => n !== 'all' && !names.has(n));
  if (unknown.length) return io.err(`Unknown crawler: ${unknown.join(', ')}. Choose from: ${[...names.values()].join(', ')}`), 2;
  const unblock = wanted.includes('all') ? [...names.values()] : wanted.map((n) => names.get(n)!);

  try {
    const saved = o.facts ? readFacts(await readFile(o.facts, 'utf8')) : null;
    const site = await crawl(positionals[0], {
      fetch: io.fetch,
      limit,
      delayMs: io.delayMs,
      onProgress: (p) => io.err(`Reading ${p.read} of ${p.total}: ${p.url}`),
    });
    const health = healthCheck(site);
    const platform = o.platform ? platformById(o.platform) : health.platform;
    if (o.json) {
      io.out(JSON.stringify({ site: site.root, platform: platform.id, summary: health.summary, checks: health.checks, crawlers: health.botsKnown ? health.bots : null, notes: site.notes }, null, 2));
    } else {
      const mark = { good: 'GOOD   ', warn: 'IMPROVE', bad: 'PROBLEM', info: 'NOTE   ' };
      io.out(`\n${site.root}  (${platform.name})\n${health.summary}\n`);
      for (const c of health.checks) io.out(`  ${mark[c.status]}  ${c.title}: ${c.found}`);
      site.notes.forEach((n) => io.out(`  ${n}`));
    }
    if (o.check) return 0;

    const facts = saved ?? extractFacts(site);
    const result = generate(site, facts, platform, { fullText: o.full, snippet: o.snippet, unblock });
    const folder = resolve(o.out);
    const write = async (name: string, data: string | Uint8Array) => {
      const target = resolve(folder, name);
      if (!target.startsWith(folder + sep)) throw new LegibleError('Refusing to write outside the output folder.');
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, data);
    };
    if (o.zip) await write('legible-files.zip', makeZip(result, platform, site.root));
    else {
      for (const f of result.files) await write(join('upload-to-your-site', f.path), f.text);
      await write('READ-ME-FIRST.txt', installText(platform, site.root, result.llmsNote));
      if (result.snippet) await write('optional-head-snippet.txt', `${result.snippet}\n`);
    }
    if (!saved) await write('facts.json', `${JSON.stringify(facts, null, 2)}\n`);

    const say = o.json ? io.err : io.out;
    say(`\nFiles written to ${folder}`);
    if (result.llmsNote) say(result.llmsNote);
    if (result.robotsNote) say(result.robotsNote);
    const still = health.botsKnown ? health.bots.filter((b) => !b.allowed && !unblock.includes(b.name)) : [];
    if (still.length && platform.ownRobots) say(`Still blocked, as your robots.txt asks: ${still.map((b) => b.name).join(', ')}. To let them in, add --unblock`);
    if (!saved) say(`Check facts.json before you publish. If you change it, run again with:  --facts ${join(o.out, 'facts.json')}`);
    return 0;
  } catch (e) {
    if (e instanceof LegibleError || (e as NodeJS.ErrnoException).code) return io.err((e as Error).message), 1;
    throw e;
  }
}
