import { strToU8, zipSync } from 'fflate';
import type { Facts, RowKey, Row, TextKey } from './facts';
import type { Platform } from './platforms';
import { diffLines, mergeRobots, type DiffLine } from './robots';
import { clean, oneLine } from './text';
import type { Page, Site } from './types';
import { pageKey } from './urls';

export interface GenerateOptions {
  /** llms-full.txt plus one text copy per page. */
  fullText?: boolean;
  /** Include the optional <head> snippet. */
  snippet?: boolean;
  /** Blocked crawlers to let in. */
  unblock?: string[];
  /** Printed as "Last updated". Defaults to today. */
  date?: string;
}

export interface OutputFile {
  /** Path on the website, e.g. "ai/index.md". */
  path: string;
  text: string;
  about: string;
}

export interface Output {
  /** Files that go on the website. */
  files: OutputFile[];
  /** null when this site can't have, or doesn't need, a new robots.txt. */
  robotsDiff: DiffLine[] | null;
  robotsNote: string;
  /** Set when the site already has an llms.txt that ours would replace. */
  llmsNote: string;
  snippet: string;
  factsUrl: string;
}

type Part =
  | { t: 'h'; text: string }
  | { t: 'p'; text: string }
  | { t: 'qa'; q: string; a: string }
  | { t: 'list'; items: { title: string; detail: string; url?: string }[] };

const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s);
const filled = (rows: Row[]) =>
  rows.map((r) => ({ title: oneLine(r.title), detail: clean(r.detail) })).filter((r) => r.title || r.detail);

/** Headings on the published page. (The form asks "What you do"; readers see "About".) */
const HEADINGS: Record<Exclude<TextKey | RowKey, 'name' | 'email' | 'phone'>, string> = {
  description: 'About',
  services: 'Services and products',
  pricing: 'Prices',
  audience: 'Who it’s for',
  location: 'Location',
  area: 'Area served',
  hours: 'Opening hours',
  booking: 'Booking and ordering',
  faq: 'Questions and answers',
  social: 'Social links',
  keyPages: 'Key pages',
};

/** The facts page as simple parts, so the Markdown and HTML can never disagree. */
function factsParts(f: Facts): Part[] {
  const parts: Part[] = [];
  const text = (key: 'description' | 'location' | 'area' | 'audience' | 'hours' | 'pricing' | 'booking') => {
    const value = clean(f[key].value);
    if (value) parts.push({ t: 'h', text: HEADINGS[key] }, { t: 'p', text: value });
  };
  const links = (key: 'services' | 'social' | 'keyPages') => {
    const items = filled(f[key]).map((r) => (isUrl(r.detail) ? { title: r.title || r.detail, detail: '', url: r.detail } : { ...r, detail: oneLine(r.detail) }));
    if (items.length) parts.push({ t: 'h', text: HEADINGS[key] }, { t: 'list', items });
  };
  text('description');
  links('services');
  text('pricing');
  text('audience');
  text('location');
  text('area');
  text('hours');
  text('booking');
  const contact = [
    { title: 'Email', detail: oneLine(f.email.value) },
    { title: 'Phone', detail: oneLine(f.phone.value) },
  ].filter((c) => c.detail);
  if (contact.length) parts.push({ t: 'h', text: 'Contact' }, { t: 'list', items: contact });
  const faq = filled(f.faq).filter((r) => r.title && r.detail);
  if (faq.length) parts.push({ t: 'h', text: HEADINGS.faq }, ...faq.map((r): Part => ({ t: 'qa', q: r.title, a: oneLine(r.detail) })));
  links('social');
  links('keyPages');
  return parts;
}

const mdLine = (s: string) => s.replace(/([\\`*[\]])/g, '\\$1').replace(/<(?=[a-z/!?])/gi, '\\<').replace(/^(#{1,6}|[>+-]|\d+\.)(?=\s)/, '\\$1');
const mdUrl = (s: string) => s.replace(/[()\s<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const mdMulti = (s: string) => s.split('\n').map(mdLine).join('  \n');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Meta {
  name: string;
  root: string;
  factsUrl: string;
  mdUrl: string;
  lang: string;
  date: string;
}

function factsMarkdown(parts: Part[], m: Meta): string {
  const body = parts.map((p) => {
    if (p.t === 'h') return `## ${mdLine(p.text)}`;
    if (p.t === 'p') return mdMulti(p.text);
    if (p.t === 'qa') return `### ${mdLine(p.q)}\n\n${mdLine(p.a)}`;
    return p.items.map((i) => (i.url ? `- [${mdLine(i.title)}](${mdUrl(i.url)})` : `- ${i.title && i.detail ? `**${mdLine(i.title)}**: ${mdLine(i.detail)}` : mdLine(i.title || i.detail)}`)).join('\n');
  });
  return `${[`# ${mdLine(m.name)}`, `Website: ${m.root}  \nLast updated: ${m.date}`, ...body].join('\n\n')}\n`;
}

function factsHtml(parts: Part[], m: Meta, description: string): string {
  const body = parts.map((p) => {
    if (p.t === 'h') return `<h2>${esc(p.text)}</h2>`;
    if (p.t === 'p') return `<p>${esc(p.text).replace(/\n/g, '<br>\n')}</p>`;
    if (p.t === 'qa') return `<h3>${esc(p.q)}</h3>\n<p>${esc(p.a)}</p>`;
    const items = p.items.map((i) =>
      i.url ? `<li><a href="${esc(i.url)}">${esc(i.title)}</a></li>` : `<li>${i.title && i.detail ? `<strong>${esc(i.title)}</strong>: ${esc(i.detail)}` : esc(i.title || i.detail)}</li>`,
    );
    return `<ul>\n${items.join('\n')}\n</ul>`;
  });
  return `<!doctype html>
<html lang="${esc(m.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(m.name)}: the facts</title>
${description ? `<meta name="description" content="${esc(description)}">\n` : ''}<link rel="canonical" href="${esc(m.factsUrl)}">
${m.mdUrl ? `<link rel="alternate" type="text/markdown" href="${esc(m.mdUrl)}">\n` : ''}</head>
<body>
<h1>${esc(m.name)}</h1>
<p>Website: <a href="${esc(m.root)}">${esc(m.root)}</a><br>
Last updated: ${esc(m.date)}</p>
${body.join('\n')}
${m.mdUrl ? `<p><a href="${esc(m.mdUrl)}">This page as plain text (Markdown)</a></p>\n` : ''}</body>
</html>
`;
}

function llmsTxt(f: Facts, m: Meta, site: Site, hasFull: boolean): string {
  const out = [`# ${mdLine(m.name)}`];
  const description = oneLine(f.description.value);
  if (description) out.push(`> ${description}`);
  const lines = [
    ['Location', f.location.value], ['Area served', f.area.value], ['Email', f.email.value], ['Phone', f.phone.value],
  ].filter(([, v]) => oneLine(v)).map(([k, v]) => `- ${k}: ${mdLine(oneLine(v))}`);
  if (lines.length) out.push(lines.join('\n'));

  const start = [`- [Business facts](${m.factsUrl}): one plain page with everything important`];
  if (m.mdUrl) start.push(`- [The same facts in Markdown](${m.mdUrl})`);
  out.push(`## Start here\n\n${start.join('\n')}`);

  const about = new Map(site.pages.map((p) => [pageKey(p.url), oneLine(p.description)]));
  const pages = filled(f.keyPages).filter((r) => isUrl(r.detail)).map((r) => {
    const note = about.get(pageKey(r.detail));
    return `- [${mdLine(r.title || r.detail)}](${mdUrl(r.detail)})${note && note !== description ? `: ${note}` : ''}`;
  });
  if (pages.length) out.push(`## Key pages\n\n${pages.join('\n')}`);
  const optional = filled(f.social).filter((r) => isUrl(r.detail)).map((r) => `- [${mdLine(r.title || r.detail)}](${mdUrl(r.detail)})`);
  if (hasFull) optional.unshift(`- [Full text of the site](${m.root}llms-full.txt)`);
  if (optional.length) out.push(`## Optional\n\n${optional.join('\n')}`);
  return `${out.join('\n\n')}\n`;
}

/** Pages worth copying: with text, and not marked "keep out of search engines". */
const copyable = (site: Site): Page[] =>
  site.pages.filter((p) => !p.noindex && p.markdown && !/\/ai\/?$/.test(new URL(p.url).pathname));

function pageCopies(site: Site): OutputFile[] {
  const used = new Set<string>();
  return copyable(site).map((p) => {
    let path = new URL(p.url).pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      /* keep the raw path */
    }
    const slug = path.toLowerCase().replace(/\.(html?|php|aspx?)$/, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'home';
    let name = slug;
    for (let n = 2; used.has(name); n++) name = `${slug}-${n}`;
    used.add(name);
    return { path: `ai/pages/${name}.md`, text: pageText(p), about: `Text copy of ${p.url}` };
  });
}
const pageText = (p: Page) => {
  const heading = /^# /m.test(p.markdown) ? '' : `# ${mdLine(p.title || p.url)}\n\n`;
  return `Source: ${p.url}\n\n${heading}${p.markdown}\n`;
};

export function generate(site: Site, facts: Facts, platform: Platform, options: GenerateOptions = {}): Output {
  const factsUrl = site.root + platform.factsPath;
  const full = !!options.fullText && platform.plainFiles && copyable(site).length > 0;
  const meta: Meta = {
    name: oneLine(facts.name.value) || new URL(site.root).hostname,
    root: site.root,
    factsUrl,
    mdUrl: platform.plainFiles ? `${factsUrl}index.md` : '',
    lang: /^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(site.pages[0]?.lang ?? '') ? site.pages[0].lang : 'en',
    date: options.date ?? new Date().toISOString().slice(0, 10),
  };
  const parts = factsParts(facts);
  const files: OutputFile[] = [
    { path: 'ai/index.md', text: factsMarkdown(parts, meta), about: 'Your facts, as plain text' },
    { path: 'ai/index.html', text: factsHtml(parts, meta, oneLine(facts.description.value)), about: 'The same facts, as a simple web page' },
    { path: 'llms.txt', text: llmsTxt(facts, meta, site, full), about: 'A short guide to your site for AI tools' },
  ];

  let robotsDiff: DiffLine[] | null = null;
  let robotsNote = '';
  if (site.root !== `${site.origin}/`) robotsNote = `robots.txt only works at ${site.origin}/robots.txt, which isn’t part of this site. So we didn’t make one.`;
  else if (site.robots.state === 'unreadable') robotsNote = 'We couldn’t read your current robots.txt, so we didn’t make a new one: it might have wiped out your rules.';
  else if (!platform.ownRobots) robotsNote = `${platform.name} looks after robots.txt itself, so there’s no file to add.`;
  else {
    const text = mergeRobots({
      current: site.robots.text,
      unblock: options.unblock ?? [],
      llmsUrl: `${site.root}llms.txt`,
      factsUrl,
      sitemaps: site.sitemaps.slice(0, 1),
    });
    robotsDiff = diffLines(site.robots.text, text);
    files.push({ path: 'robots.txt', text, about: 'Your robots.txt, with AI crawlers allowed' });
  }

  if (full) {
    const copies = pageCopies(site);
    files.push({ path: 'llms-full.txt', text: copyable(site).map(pageText).join('\n---\n\n'), about: 'The text of every page we read, in one file' }, ...copies);
  }
  const snippet = platform.plainFiles ? `<link rel="alternate" type="text/markdown" href="${esc(meta.mdUrl)}" title="${esc(meta.name)}: the facts">` : '';
  const llmsNote = site.llms.state === 'found' ? 'Your site already has an llms.txt. Adding this one replaces it, so compare the two first. If you prefer yours, keep it and leave ours out.' : '';
  return { files, robotsDiff, robotsNote, llmsNote, snippet: options.snippet ? snippet : '', factsUrl };
}

export function installText(platform: Platform, root: string, llmsNote = ''): string {
  const steps = platform.steps(root).map((s, i) => {
    const todo = s.todo.map((t) => `   - ${t}`).join('\n');
    return `${i + 1}. ${s.title}${s.optional ? ' (optional)' : ''}\n${todo}${s.note ? `\n   Note: ${s.note}` : ''}`;
  });
  const help = platform.help.length ? `\n\nOfficial help:\n${platform.help.map((h) => `- ${h.label}: ${h.url}`).join('\n')}` : '';
  return `HOW TO ADD THESE FILES TO YOUR SITE (${platform.name})\n\n${llmsNote ? `IMPORTANT: ${llmsNote}\n\n` : ''}${steps.join('\n\n')}${help}

Good to know
- These files hold the same facts your visitors see. Keep it that way: hidden text or
  different facts for AI tools can get a site penalised by search engines.
- Nobody can promise that an AI tool will mention or recommend you. These files only
  make your site easier to read correctly.
- When your prices, hours or services change, update these files too.

Made with Legible, by Antonis Sigalas. https://github.com/antwnakys/Legible
`;
}

export function makeZip(output: Output, platform: Platform, root: string): Uint8Array {
  const entries: Record<string, Uint8Array> = { 'READ-ME-FIRST.txt': strToU8(installText(platform, root, output.llmsNote)) };
  for (const f of output.files) entries[`upload-to-your-site/${f.path}`] = strToU8(f.text);
  if (output.snippet) {
    entries['optional-head-snippet.txt'] = strToU8(
      `This is optional. If you skip it, everything else still works.\n\nIt tells tools that a plain-text version of your facts exists. If you or your web\nperson can edit your site's <head>, paste this line there:\n\n${output.snippet}\n`,
    );
  }
  return zipSync(entries, { level: 6 });
}
