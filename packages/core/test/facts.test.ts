import { beforeAll, describe, expect, it } from 'vitest';
import { applyAiAnswer, buildAiRequest, crawl, emptyFacts, extractFacts, healthCheck, readModels, type Facts, type Site } from '../src';
import { CAFE, cafe, fakeSite, plumber } from './helpers';

const read = async (f: { fetch: Parameters<typeof crawl>[1]['fetch'] }, url: string) => crawl(url, { fetch: f.fetch, delayMs: 0 });

describe('a café without structured data', () => {
  let site: Site;
  let f: Facts;
  beforeAll(async () => {
    site = await read(cafe(), CAFE);
    f = extractFacts(site);
  });
  it('finds the basics and says where', () => {
    expect(f.name).toMatchObject({ value: 'Olive & Fig', origin: 'site' });
    expect(f.location).toMatchObject({ value: '12 Harbour Lane, Port Alba PA1 2FG', source: `${CAFE}contact` });
    expect(f.email).toMatchObject({ value: 'hello@oliveandfig.example', source: `${CAFE}contact` });
    expect(f.phone.value).toBe('+1 555 010 0142');
    expect(f.hours.value.split('\n')).toEqual(['Monday: Closed', 'Tuesday to Friday: 07:30–16:00', 'Saturday and Sunday: 08:30–17:00']);
    expect(f.area.value).toContain('Port Alba and Eastquay');
    expect(f.audience.value).toContain('perfect for families');
    expect(f.booking.value).toBe(`Book a table: ${CAFE}book`);
  });
  it('reads the menu with prices', () => {
    expect(f.services).toHaveLength(6);
    expect(f.services[0]).toMatchObject({ title: 'Flat white', detail: '$3.80', source: `${CAFE}menu` });
    expect(f.pricing.value).toBe('Children’s portions are $2 less.');
  });
  it('reads the FAQ and social links', () => {
    expect(f.faq.map((q) => q.title)).toEqual(['Are dogs welcome?', 'Do you have gluten-free options?', 'Is there parking?']);
    expect(f.social.map((s) => s.title)).toEqual(['Instagram', 'Facebook']);
  });
  it('lists key pages, without private or legal ones', () => {
    const urls = f.keyPages.map((p) => p.detail).join();
    expect(urls).toContain('/menu');
    expect(urls).not.toMatch(/thanks|privacy|staff/);
  });
  it('ignores hidden keyword stuffing', () => {
    expect(JSON.stringify([f, site.pages.map((p) => p.markdown)])).not.toContain('cheap cafe');
  });
  it('only uses words that are on the site', () => {
    const all = site.pages.flatMap((p) => [p.title, p.description, ...p.blocks.map((b) => b.text)]).join(' ');
    for (const r of [...f.services, ...f.faq]) expect(all).toContain(r.title);
  });
});

describe('other sites', () => {
  it('prefers structured data', async () => {
    const f = extractFacts(await read(plumber(), 'https://brightpipe.example'));
    expect(f.name.value).toBe('Bright Pipe Plumbing');
    expect(f.location.value).toBe('4 Mill Row, WM1 1AA Westmere, GB');
    expect(f.area.value).toBe('Westmere, Northwick');
    expect(f.hours.value).toBe('Monday to Friday: 08:00–18:00\nSaturday: 09:00–13:00');
    expect(f.email.value).toBe('jobs@brightpipe.example');
    expect(f.services.map((s) => s.title)).toEqual(['Boiler repair', 'Leak detection']);
    expect(f.pricing.value).toContain('£60');
    expect(JSON.stringify(f)).not.toContain('£500'); // blog posts aren't price lists
    expect(f.faq).toEqual([]); // "Ready to start?" is not an FAQ
  });
  it('reads Greek', async () => {
    const f = extractFacts(await read(fakeSite('taverna', 'tokyma.example'), 'https://tokyma.example'));
    expect(f.services[0]).toMatchObject({ title: 'Χωριάτικη σαλάτα', detail: '7,50 €' });
    expect(f.hours.value).toBe('Τρίτη έως Κυριακή 12:00 – 23:30\nΔευτέρα κλειστά');
    expect(f.booking.value).toContain('2100000000');
  });
  it('leaves everything empty when the site says nothing', async () => {
    const f = extractFacts(await read(fakeSite('app-only', 'shoply.example'), 'https://shoply.example'));
    const { name, keyPages, ...rest } = f;
    expect(rest).toEqual((({ name: _n, keyPages: _k, ...r }) => r)(emptyFacts()));
    expect(keyPages).toHaveLength(1);
    expect(name.value).toBe('');
  });
});

describe('health check', () => {
  const status = (site: Site) => Object.fromEntries(healthCheck(site).checks.map((c) => [c.id, c.status]));
  it('flags blocked crawlers and missing files', async () => {
    const site = await read(cafe(), CAFE);
    expect(status(site)).toEqual({ crawlers: 'bad', text: 'good', facts: 'warn', llms: 'warn', sitemap: 'good', schema: 'warn' });
    expect(healthCheck(site).summary).toBe('2 good, 3 to improve, 1 problem');
  });
  it('is only amber when training crawlers alone are blocked', async () => {
    const site = await read(cafe({ '/robots.txt': { body: 'User-agent: GPTBot\nDisallow: /', type: 'text/plain' } }), CAFE);
    expect(status(site).crawlers).toBe('warn');
  });
  it('spots pages that need JavaScript', async () => {
    expect(status(await read(fakeSite('app-only', 'shoply.example'), 'https://shoply.example')).text).toBe('bad');
  });
  it('does not claim to know about blocks it can’t see', async () => {
    const site = await read(cafe({ '/robots.txt': { status: 503 }, '/': { body: '<p>Hi</p>', headers: { server: 'cloudflare' } } }), CAFE);
    expect(healthCheck(site)).toMatchObject({ botsKnown: false });
    expect(status(site)).toMatchObject({ crawlers: 'warn', firewall: 'info' });
  });
  it.each([
    ['wordpress', '<meta name="generator" content="WordPress 6.9">', {}],
    ['wix', '<meta name="generator" content="Wix.com Website Builder">', {}],
    ['squarespace', '<img src="https://images.squarespace-cdn.com/x.jpg">', {}],
    ['shopify', '<script src="https://cdn.shopify.com/x.js"></script>', {}],
    ['webflow', '<html data-wf-site="1">', {}],
    ['netlify', '<p>', { server: 'Netlify' }],
    ['vercel', '<p>', { 'x-vercel-id': 'x' }],
    ['github-pages', '<p>', { server: 'GitHub.com' }],
    ['wordpress', '<link href="/wp-content/x.css">', { 'x-vercel-id': 'x' }],
    ['other', '<p>We love Wix and WordPress</p>', {}],
  ])('recognises %s', async (id, body, headers) => {
    const site = await crawl(CAFE, { fetch: cafe({ '/': { body, headers } }).fetch, delayMs: 0, limit: 1 });
    expect(healthCheck(site).platform.id).toBe(id);
  });
});

describe('AI answers', () => {
  const answer = (facts: unknown[]) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify({ facts }) }] });
  let site: Site;
  beforeAll(async () => {
    site = await read(cafe(), CAFE);
  });

  it('accepts a fact whose quote is on the site, and finds its page', () => {
    const r = applyAiAnswer(emptyFacts(), site, 'anthropic', answer([{ field: 'description', title: '', value: 'A small family café on the harbour', quote: 'Olive & Fig is a small family café on the harbour.' }]));
    expect(r).toMatchObject({ added: 1, dropped: 0 });
    expect(r.facts.description).toMatchObject({ origin: 'ai', source: CAFE });
  });
  it.each([
    ['an invented quote', { field: 'area', title: '', value: 'All of Europe', quote: 'We serve all of Europe.' }],
    ['a real quote with a changed number', { field: 'pricing', title: '', value: 'Children’s portions are $5 less.', quote: 'Children’s portions are $2 less.' }],
    ['a real quote for an unrelated claim', { field: 'audience', title: '', value: 'Award-winning luxury dining', quote: 'We bake every morning' }],
    ['no quote', { field: 'area', title: '', value: 'Port Alba', quote: '' }],
  ])('drops %s', (_name, item) => {
    expect(applyAiAnswer(emptyFacts(), site, 'anthropic', answer([item]))).toMatchObject({ added: 0, dropped: 1 });
  });
  it('never overwrites what is already there', () => {
    const mine = { ...emptyFacts(), description: { value: 'Mine', origin: 'you' as const } };
    const r = applyAiAnswer(mine, site, 'anthropic', answer([{ field: 'description', title: '', value: 'small family café', quote: 'small family café' }]));
    expect(r.facts.description.value).toBe('Mine');
  });
  it('reads all three providers, and explains bad answers', () => {
    const text = JSON.stringify({ facts: [] });
    expect(applyAiAnswer(emptyFacts(), site, 'openai', { status: 'completed', output: [{ type: 'reasoning' }, { content: [{ type: 'output_text', text }] }] }).added).toBe(0);
    expect(applyAiAnswer(emptyFacts(), site, 'gemini', { candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }).added).toBe(0);
    expect(() => applyAiAnswer(emptyFacts(), site, 'anthropic', { stop_reason: 'refusal', content: [] })).toThrow(/declined/);
    expect(() => applyAiAnswer(emptyFacts(), site, 'openai', {})).toThrow(/couldn’t understand/);
  });
  it('suggests the newest suitable model on the account', () => {
    const list = (...ids: string[]) => ({ data: ids.map((id) => ({ id })) });
    expect(readModels('openai', list('gpt-8-mini', 'gpt-9.2-mini', 'gpt-9.10-mini', 'gpt-9.10-mini-audio', 'gpt-10')).suggested).toBe('gpt-9.10-mini');
    expect(readModels('anthropic', list('claude-opus-8-20990101', 'claude-opus-8-1', 'claude-other-9')).suggested).toBe('claude-opus-8-1');
    const models = [{ name: 'models/gemini-9-flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-99-flash', supportedGenerationMethods: [] }];
    expect(readModels('gemini', { models })).toEqual({ names: ['gemini-9-flash'], suggested: 'gemini-9-flash' });
    expect(readModels('openai', null)).toEqual({ names: [], suggested: '' });
  });
  it('sends page text only, without private pages', () => {
    const sent = JSON.stringify(buildAiRequest(site, 'openai', 'm').body);
    expect(sent).toContain('Flat white');
    expect(sent).not.toMatch(/booking code|cheap cafe|<main>/);
  });
});
