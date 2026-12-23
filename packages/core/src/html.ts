import { Parser } from 'htmlparser2';
import { clean, oneLine, wordCount } from './text';
import type { Block, BlockKind, Link, Page } from './types';

type Node = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: Node[];
};

/** Real pages nest a few dozen levels. Anything past this is broken or hostile, and is ignored. */
const MAX_DEPTH = 400;

/** Build a small tree, and stop reading at a nesting depth no real page has. */
function parseTree(html: string): Node {
  const root: Node = { type: 'root', children: [] };
  const open: Node[] = [root];
  const parser = new Parser({
    onopentag(name, attribs) {
      const node: Node = { type: 'tag', name, attribs, children: [] };
      open[open.length - 1].children!.push(node);
      open.push(node);
      if (open.length > MAX_DEPTH) parser.pause();
    },
    ontext(data) {
      open[open.length - 1].children!.push({ type: 'text', data });
    },
    onclosetag() {
      if (open.length > 1) open.pop();
    },
  });
  parser.end(html);
  return root;
}

/** Every element in document order. Uses its own stack, so deep pages can't exhaust the call stack. */
function elements(root: Node): Node[] {
  const out: Node[] = [];
  const stack: Node[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (node.name) out.push(node);
    for (let i = (node.children?.length ?? 0) - 1; i >= 0; i--) stack.push(node.children![i]);
  }
  return out;
}

/** Raw text directly inside an element such as <title> or <script>. */
const rawText = (node?: Node) => (node?.children ?? []).map((c) => c.data ?? '').join('');

const SKIP = new Set(['title', 'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'object', 'form', 'button', 'select', 'head', 'dialog']);
const BLOCK = new Set(
  'address article aside blockquote body dd details div dl dt fieldset figcaption figure footer h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table tbody td tfoot th thead tr ul'.split(' '),
);

/** Text people can't see never reaches the generated files. */
function isHidden(a: Record<string, string>): boolean {
  return (
    'hidden' in a ||
    a['aria-hidden'] === 'true' ||
    /display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style ?? '') ||
    /(^|\s)(sr-only|visually-hidden|screen-reader-text|screen-reader-only)(\s|$)/.test(a.class ?? '')
  );
}

const mdText = (s: string) => s.replace(/([\\`*_[\]])/g, '\\$1').replace(/<(?=[a-z/!?])/gi, '\\<');

function absolute(href: string | undefined, base: string): string {
  if (!href) return '';
  try {
    return new URL(href.trim(), base).href;
  } catch {
    return '';
  }
}

function readBlocks(body: Node, base: string, hasMain: boolean): { blocks: Block[]; links: Link[]; words: number } {
  const blocks: Block[] = [];
  const links: Link[] = [];
  let words = 0;
  let plain = '';
  let md = '';
  let depth = 0;
  let afterLink = -1;

  const flush = (kind: BlockKind, level: number, region: Block['region'], inNav: boolean) => {
    const text = clean(plain);
    const markdown = clean(md);
    plain = md = '';
    if (!text) return;
    words += wordCount(text);
    if (!inNav) blocks.push({ kind, level, text, md: markdown, region });
  };

  const walk = (node: Node, kind: BlockKind, level: number, region: Block['region'], inNav: boolean) => {
    if (depth > MAX_DEPTH) return;
    depth++;
    visit(node, kind, level, region, inNav);
    depth--;
  };

  const visit = (node: Node, kind: BlockKind, level: number, region: Block['region'], inNav: boolean) => {
    if (node.type === 'text') {
      const t = (node.data ?? '').replace(/\s+/g, ' ');
      plain += t;
      md += mdText(t);
      return;
    }
    if (!node.children || !node.name) return;
    const name = node.name;
    const attrs = node.attribs ?? {};
    if (SKIP.has(name) || isHidden(attrs)) return;
    if (name === 'br') {
      plain += '\n';
      md += '\n';
      return;
    }
    if (name === 'a') {
      // Links side by side are separate words, even if only the styling spaces them out.
      if (afterLink === plain.length && /\S$/.test(plain)) {
        plain += ' ';
        md += ' ';
      }
      const plainStart = plain.length;
      const mdStart = md.length;
      node.children.forEach((c) => walk(c, kind, level, region, inNav));
      const url = absolute(attrs.href, base);
      // A link wrapped around whole blocks has already been flushed; use its label instead.
      const text = oneLine(plain.length >= plainStart ? plain.slice(plainStart) : '') || oneLine(attrs['aria-label'] ?? attrs.title ?? '');
      if (url) {
        links.push({ url, text });
        if (/^https?:/.test(url) && md.length > mdStart && text) {
          md = `${md.slice(0, mdStart)}[${mdText(text)}](${url.replace(/[()\s]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)})`;
        }
      }
      afterLink = plain.length;
      return;
    }
    if (!BLOCK.has(name)) {
      node.children.forEach((c) => walk(c, kind, level, region, inNav));
      return;
    }

    flush(kind, level, region, inNav);
    let k: BlockKind = kind;
    let l = 0;
    let r = region;
    let nav = inNav;
    if (/^h[1-6]$/.test(name)) [k, l] = ['heading', Number(name[1])];
    else if (name === 'summary') [k, l] = ['question', 3];
    else if (name === 'li') k = 'item';
    else if (name === 'address') k = 'address';
    else if (name === 'main') r = 'main';
    else if (name === 'nav' || attrs.role === 'navigation') nav = true;
    else if (name === 'footer' || (name === 'header' && region === 'edge')) r = 'edge';

    if (name === 'tr') {
      const cells = node.children.filter((c) => c.name === 'td' || c.name === 'th');
      const parts: [string, string][] = [];
      for (const cell of cells) {
        (cell.children ?? []).forEach((c) => {
          // Cells are flattened: a row reads as one line.
          if (c.name && BLOCK.has(c.name)) {
            plain += ' ';
            md += ' ';
          }
          walkInline(c);
        });
        parts.push([oneLine(plain), oneLine(md)]);
        plain = md = '';
      }
      plain = parts.map((p) => p[0]).filter(Boolean).join(' | ');
      md = parts.map((p) => p[1]).filter(Boolean).join(' | ');
      flush('row', 0, r, nav);
      return;
    }
    node.children.forEach((c) => walk(c, k, l, r, nav));
    flush(k, l, r, nav);
  };

  const walkInline = (node: Node) => {
    if (depth > MAX_DEPTH) return;
    if (node.type === 'text' || node.name === 'a' || node.name === 'br') walk(node, 'row', 0, 'main', false);
    else if (node.children && node.name && !SKIP.has(node.name) && !isHidden(node.attribs ?? {})) {
      depth++;
      node.children.forEach(walkInline);
      depth--;
      plain += ' ';
      md += ' ';
    }
  };

  const start: Block['region'] = hasMain ? 'edge' : 'main';
  (body.children ?? []).forEach((c) => {
    const outer = !hasMain && (c.name === 'header' || c.name === 'footer') ? 'edge' : start;
    walk(c, 'text', 0, outer, false);
  });
  flush('text', 0, start, false);
  return { blocks, links, words };
}

export function toMarkdown(blocks: Block[]): string {
  const out: string[] = [];
  let previous: BlockKind | '' = '';
  for (const b of blocks) {
    const text = b.md.replace(/\n/g, b.kind === 'heading' || b.kind === 'question' ? ' ' : '  \n');
    const line =
      b.kind === 'heading' || b.kind === 'question'
        ? `${'#'.repeat(b.level)} ${text}`
        : b.kind === 'item' || b.kind === 'row'
          ? `- ${text.replace(/\n/g, '\n  ')}`
          : text.replace(/^([#>+-]|\d+\.)(?=\s)/, '\\$1');
    const sameList = (b.kind === 'item' || b.kind === 'row') && previous === b.kind;
    out.push((out.length && !sameList ? '\n' : '') + line);
    previous = b.kind;
  }
  return out.join('\n').trim();
}

function flattenJsonLd(value: unknown, out: Record<string, unknown>[], depth = 0): void {
  if (depth > 6) return;
  if (Array.isArray(value)) value.forEach((v) => flattenJsonLd(v, out, depth + 1));
  else if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (obj['@type']) out.push(obj);
    if (obj['@graph']) flattenJsonLd(obj['@graph'], out, depth + 1);
    if (obj.mainEntity && obj['@type'] !== 'FAQPage') flattenJsonLd(obj.mainEntity, out, depth + 1);
  }
}

export function parsePage(html: string, url: string, keepHtml = false): Page {
  const document = parseTree(html);
  const all = elements(document);
  const first = (name: string) => all.find((n) => n.name === name);
  const metas = all.filter((n) => n.name === 'meta');
  const meta = (name: string) => oneLine(metas.find((m) => (m.attribs?.name ?? m.attribs?.property ?? '').toLowerCase() === name)?.attribs?.content ?? '');
  const base = absolute(first('base')?.attribs?.href, url) || url;

  const jsonLd: Record<string, unknown>[] = [];
  for (const s of all) {
    if (s.name !== 'script' || !/^application\/ld\+json/i.test(s.attribs?.type ?? '')) continue;
    try {
      flattenJsonLd(JSON.parse(rawText(s).trim().replace(/^<!--|-->$/g, '')), jsonLd);
    } catch {
      /* broken structured data is common; the health check just won't count it */
    }
  }

  // Pages without a <body> tag are still pages.
  const body = first('body') ?? first('html') ?? document;
  const { blocks, links, words } = readBlocks(body, base, !!first('main'));
  const robots = `${meta('robots')} ${meta('googlebot')}`.toLowerCase();
  const main = blocks.filter((b) => b.region === 'main');

  return {
    url,
    title: oneLine(rawText(first('title'))),
    h1: main.find((b) => b.kind === 'heading' && b.level === 1)?.text ?? '',
    description: meta('description') || meta('og:description'),
    siteName: meta('og:site_name'),
    lang: (first('html')?.attribs?.lang ?? '').trim(),
    generator: meta('generator'),
    noindex: /noindex|\bnone\b/.test(robots),
    nofollow: /nofollow|\bnone\b/.test(robots),
    links,
    jsonLd,
    otherStructuredData: all.some((n) => n.attribs && (('itemscope' in n.attribs && 'itemtype' in n.attribs) || ('typeof' in n.attribs && 'vocab' in n.attribs))),
    blocks,
    wordCount: words,
    needsJavaScript: words < 40 && !!first('script'),
    markdown: toMarkdown(main),
    ...(keepHtml ? { html } : {}),
  };
}
