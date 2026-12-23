import { clean, fold, oneLine, sentences } from './text';
import type { Block, Page, Site } from './types';
import { pageKey, pageKind, pageRank, type PageKind } from './urls';

export type Origin = 'site' | 'ai' | 'you';
export interface Field {
  value: string;
  /** The page it came from. */
  source?: string;
  origin?: Origin;
}
export interface Row {
  title: string;
  detail: string;
  source?: string;
  origin?: Origin;
}

export const TEXT_FIELDS = [
  { key: 'name', label: 'Business name', hint: '' },
  { key: 'description', label: 'What you do', hint: 'One or two plain sentences.', lines: 3 },
  { key: 'location', label: 'Address or location', hint: '', lines: 2 },
  { key: 'area', label: 'Area you serve', hint: 'For example: Athens and nearby islands.' },
  { key: 'audience', label: 'Who you serve', hint: 'For example: families, small offices, wedding planners.', lines: 2 },
  { key: 'hours', label: 'Opening hours', hint: 'One line per day or group of days.', lines: 4 },
  { key: 'pricing', label: 'Prices, or how pricing works', hint: 'Only what you’re happy for anyone to see.', lines: 4 },
  { key: 'booking', label: 'How to book or order', hint: '', lines: 3 },
  { key: 'email', label: 'Email', hint: '' },
  { key: 'phone', label: 'Phone', hint: '' },
] as const satisfies readonly { key: string; label: string; hint: string; lines?: number }[];

export const ROW_FIELDS = [
  { key: 'services', label: 'Services or products', titleLabel: 'Name', detailLabel: 'Details or price', add: 'Add a service or product' },
  { key: 'faq', label: 'Questions people ask', titleLabel: 'Question', detailLabel: 'Answer', add: 'Add a question' },
  { key: 'social', label: 'Social links', titleLabel: 'Name', detailLabel: 'Link', add: 'Add a social link' },
  { key: 'keyPages', label: 'Key pages', titleLabel: 'Name', detailLabel: 'Link', add: 'Add a page' },
] as const;

export type TextKey = (typeof TEXT_FIELDS)[number]['key'];
export type RowKey = (typeof ROW_FIELDS)[number]['key'];
export type Facts = Record<TextKey, Field> & Record<RowKey, Row[]>;

export const emptyFacts = (): Facts => ({
  name: { value: '' }, description: { value: '' }, location: { value: '' }, area: { value: '' }, audience: { value: '' },
  hours: { value: '' }, pricing: { value: '' }, booking: { value: '' }, email: { value: '' }, phone: { value: '' },
  services: [], faq: [], social: [], keyPages: [],
});

type Obj = Record<string, unknown>;
type Found = { value: string; source: string } | null;

const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const nameOf = (v: unknown): string => (isObj(v) ? oneLine(v.name) : oneLine(v));
const typesOf = (o: Obj) => asList(o['@type']).map(String);

const NOT_A_BUSINESS =
  /^(WebSite|WebPage|AboutPage|ContactPage|CollectionPage|ItemPage|FAQPage|BreadcrumbList|ListItem|ImageObject|VideoObject|SearchAction|ReadAction|Person|Article|BlogPosting|NewsArticle|Blog|Offer|AggregateOffer|OfferCatalog|Product|Service|Event|Review|AggregateRating|Question|Answer|PostalAddress|Menu|MenuItem|MenuSection|ItemList|SiteNavigationElement|WPHeader|WPFooter|HowTo|Recipe|Course|JobPosting|ContactPoint|Place|City|Country)$/;
const isBusiness = (o: Obj) => typesOf(o).some((t) => t && !NOT_A_BUSINESS.test(t)) && !!(o.address || o.telephone || o.openingHours || o.openingHoursSpecification || typesOf(o).some((t) => /Organization|Business|Store|Restaurant|Cafe|Corporation|Service$|Hotel|Clinic|Dentist|Salon/i.test(t)));

// No \b here: it doesn't understand Greek. E = "edge of a word".
const word = (alternatives: string) => new RegExp(`(?:^|[^\\p{L}])(?:${alternatives})(?![\\p{L}])`, 'iu');

const DAY = word(
  'mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays|daily|every ?day|weekdays|weekends?|bank holidays?|public holidays?|δευτέρα|τρίτη|τετάρτη|πέμπτη|παρασκευή|σάββατο|κυριακή|δευ|τρι|τετ|πεμ|παρ|σαβ|κυρ|καθημερινά|καθημερινές|σαββατοκύριακο',
);
const HOURS = /\d{1,2}([:.]\d{2})?\s*(a\.?m\.?|p\.?m\.?|π\.?μ\.?|μ\.?μ\.?)?\s*(-|–|—|to|until|till|έως|μέχρι|με)\s*\d{1,2}([:.]\d{2})?\s*(a\.?m\.?|p\.?m\.?|π\.?μ\.?|μ\.?μ\.?)?/iu;
const CLOSED = word('closed|by appointment|κλειστά|κλειστό|24 hours|24ωρο|24/7');
const PRICE = /(?:[€$£]\s?\d[\d.,]*|\d[\d.,]*\s?(?:€|£|euros?(?![a-z])|ευρώ|EUR(?![a-z])|USD(?![a-z])|GBP(?![a-z])))/iu;
const PRICING_TALK = word('free (?:quotes?|estimates?|consultations?)|prices? (?:start|from|vary|depend)[a-z]*|priced? per|per hour|hourly rate|fixed price|call[- ]out (?:fee|charge)|δωρεάν (?:προσφορά|εκτίμηση)|τιμές από');
const AREA_TALK = word(
  'areas? (?:we )?(?:cover|serve|covered|served)|service areas?|we (?:cover|deliver to|travel to|work across|work throughout)|serving (?:all of |the whole of |customers |clients |homes |families |businesses )?(?:in |across |throughout |around )?(?=\\p{Lu})|εξυπηρετούμε (?:όλη|όλο|όλες|την|το|τις)|περιοχές (?:που )?(?:εξυπηρ\\p{L}*|κάλυψης)',
);
const AUDIENCE_TALK = word(
  'we (?:help|work with|work for|support)|our (?:clients|customers) (?:are|include|range)|designed for|perfect for|ideal for|made for|suitable for|οι πελάτες μας|απευθυνόμαστε|συνεργαζόμαστε με|ιδανικό για',
);
const BOOK_TALK = word(
  'book|booking|bookings|reserve|reservations?|order online|order now|place an order|make an appointment|appointments?|schedule (?:a|an|your)|(?:get|request|ask for) (?:a|your) (?:free )?quote|κράτηση|κρατήσεις|κλείστε|παραγγελία|παραγγείλτε|ραντεβού|ζητήστε προσφορά',
);
const SERVICES_HEAD = word('services?|what we (?:do|offer)|products?|menu|treatments?|our work includes|classes|courses|υπηρεσίες|προϊόντα|μενού|τι κάνουμε|τι προσφέρουμε');
const FAQ_HEAD = word('faqs?|frequently asked|common questions|questions|συχνές ερωτήσεις|ερωτήσεις');
const NOT_A_SERVICE = word(
  'contact|faqs?|questions|testimonials?|reviews?|opening|hours|about|why (?:choose )?us|get in touch|find us|visit us|book|call us|newsletter|follow us|gallery|our team|prices?|pricing|related|read more|learn more|areas?|επικοινωνία|ωράριο|σχετικά|συχνές|τιμές',
);

const SOCIAL: [RegExp, string][] = [
  [/(^|\.)facebook\.com$/, 'Facebook'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(twitter|x)\.com$/, 'X'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn'], [/(^|\.)youtube\.com$/, 'YouTube'], [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)pinterest\.[a-z.]+$/, 'Pinterest'], [/(^|\.)threads\.(net|com)$/, 'Threads'], [/(^|\.)bsky\.app$/, 'Bluesky'],
  [/(^|\.)tripadvisor\.[a-z.]+$/, 'Tripadvisor'], [/(^|\.)yelp\.[a-z.]+$/, 'Yelp'], [/(^|\.)github\.com$/, 'GitHub'],
];

function socialName(href: string): string {
  try {
    const u = new URL(href);
    if (u.pathname.length < 2 || /\/(sharer?|intent|share-offsite|shareArticle|pin\/create|dialog|plugins|hashtag)([/.]|$)/i.test(u.pathname)) return '';
    return SOCIAL.find(([re]) => re.test(u.hostname))?.[1] ?? '';
  } catch {
    return '';
  }
}

function address(v: unknown): string {
  if (typeof v === 'string') return oneLine(v);
  if (!isObj(v)) return '';
  const place = [oneLine(v.postalCode), oneLine(v.addressLocality)].filter(Boolean).join(' ');
  return [oneLine(v.streetAddress), place, oneLine(v.addressRegion), nameOf(v.addressCountry)].filter(Boolean).join(', ');
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function hoursFromSchema(o: Obj): string {
  const lines = asList(o.openingHours).map(oneLine).filter(Boolean);
  for (const spec of asList(o.openingHoursSpecification)) {
    if (!isObj(spec) || spec.validFrom) continue; // dated entries are one-off holidays
    const days = asList(spec.dayOfWeek)
      .map((d) => nameOf(isObj(d) ? (d.name ?? d['@id']) : d).replace(/^.*[/#]/, ''))
      .sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));
    if (!days.length) continue;
    const idx = days.map((d) => DAYS.indexOf(d));
    const run = days.length > 2 && idx.every((d, i) => d >= 0 && (!i || d === idx[i - 1] + 1));
    const time = (t: unknown) => oneLine(t).replace(/^(\d{2}:\d{2}):00.*$/, '$1');
    const [open, close] = [time(spec.opens), time(spec.closes)];
    const label = run ? `${days[0]} to ${days[days.length - 1]}` : days.join(', ');
    if (open && close) lines.push(`${label}: ${open === '00:00' && close === '00:00' ? 'closed' : `${open}–${close}`}`);
  }
  return [...new Set(lines)].join('\n');
}

const priceOf = (offer: unknown): string => {
  const o = asList(offer).find(isObj);
  if (!o) return '';
  const price = oneLine(o.price ?? o.lowPrice);
  const from = o.lowPrice && !o.price ? 'from ' : '';
  return price && price !== '0' ? `${from}${price} ${oneLine(o.priceCurrency)}`.trim() : '';
};

/** "Flat white – €3.50" → name and detail. */
function splitItem(text: string): [string, string] {
  const line = oneLine(text);
  const cells = line.split(' | ');
  if (cells.length > 1) return [cells[0], cells.slice(1).join(', ')];
  const m = /^(.{2,60}?)\s*(?:\.{3,}|\s[–—-]\s|:\s)\s*(.+)$/u.exec(line);
  if (m) return [m[1], m[2]];
  const price = PRICE.exec(line);
  if (price && price.index > 2) return [line.slice(0, price.index).replace(/[\s,.–—-]+$/, ''), line.slice(price.index)];
  return line.length <= 80 ? [line, ''] : ['', ''];
}

/** Blocks after heading `i`, up to the next heading of the same or higher level. */
function section(blocks: Block[], i: number): Block[] {
  let end = i + 1;
  while (end < blocks.length && !(blocks[end].kind === 'heading' && blocks[end].level <= blocks[i].level)) end++;
  return blocks.slice(i + 1, end);
}

function servicesIn(blocks: Block[]): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind === 'item' || b.kind === 'row') {
      out.push(splitItem(b.text));
      continue;
    }
    if (b.kind !== 'heading') continue;
    const inside = section(blocks, i);
    const skip = NOT_A_SERVICE.test(b.text) || /[?;]\s*$/.test(b.text);
    if (skip) {
      i += inside.length;
      continue;
    }
    const next = inside[0];
    if (next?.kind === 'text' && b.text.length <= 80) {
      out.push([oneLine(b.text), oneLine(next.text)]);
      i += inside.length; // bullets under a described service are its features
    }
    // Otherwise the heading is a category ("Coffee"): its items follow and are read next.
  }
  return out.filter(([t]) => t && /\p{L}/u.test(t));
}

/**
 * Fill the form from the site's own words. Everything here is copied, never written:
 * a field with no clear match stays empty.
 */
export function extractFacts(site: Site): Facts {
  const facts = emptyFacts();
  const kinds = new Map<Page, PageKind>(site.pages.map((p) => [p, pageKind(p.url, site.root)]));
  const pages = site.pages
    .filter((p) => !p.noindex && !['article', 'legal'].includes(kinds.get(p)!) && !/\/ai\/?$/.test(new URL(p.url).pathname))
    .sort((a, b) => pageRank(a.url, site.root) - pageRank(b.url, site.root));
  if (!pages.length) return facts;
  const home = pages[0];
  const businesses = pages.flatMap((p) => p.jsonLd.filter(isBusiness).map((o) => ({ o, source: p.url })));
  /** Pages of these kinds first, then the rest. */
  const prefer = (...wanted: PageKind[]) => {
    const rank = (p: Page) => (wanted.includes(kinds.get(p)!) ? wanted.indexOf(kinds.get(p)!) : wanted.length);
    return [...pages].sort((a, b) => rank(a) - rank(b));
  };
  const fromSchema = (read: (o: Obj) => string): Found => {
    for (const { o, source } of businesses) {
      const value = read(o);
      if (value) return { value, source };
    }
    return null;
  };
  const set = (key: TextKey, ...tries: (() => Found)[]) => {
    for (const attempt of tries) {
      const hit = attempt();
      if (hit?.value) {
        facts[key] = { value: hit.value, source: hit.source, origin: 'site' };
        return;
      }
    }
  };
  /** First page with sentences that match, in the site's own words. */
  const say = (re: RegExp, order: Page[], max = 1): Found => {
    for (const p of order) {
      const hits = p.blocks
        .filter((b) => b.kind !== 'heading' && b.kind !== 'question')
        .flatMap((b) => sentences(b.text))
        .filter((s) => s.length >= 15 && s.length <= 260 && re.test(s));
      if (hits.length) return { value: [...new Set(hits)].slice(0, max).join(' '), source: p.url };
    }
    return null;
  };

  // Name. Titles look like "Page | Business", so the part most pages share is the business.
  set(
    'name',
    () => fromSchema((o) => oneLine(o.name)),
    () => ({ value: home.siteName, source: home.url }),
    () => {
      const parts = (t: string) => t.split(/\s+[|–—·•-]\s+|\s*[|»]\s*/).map((s) => s.trim()).filter(Boolean);
      const counts = new Map<string, number>();
      for (const p of pages) for (const part of new Set(parts(p.title))) counts.set(part, (counts.get(part) ?? 0) + 1);
      const best = [...counts].sort((a, b) => b[1] - a[1])[0];
      return best && best[1] > 1 ? { value: best[0], source: home.url } : null;
    },
    () => (home.h1.length <= 60 ? { value: oneLine(home.h1), source: home.url } : null),
  );
  set(
    'description',
    () => fromSchema((o) => clean(o.description)),
    () => ({ value: home.description, source: home.url }),
    () => {
      const p = home.blocks.find((b) => b.region === 'main' && b.kind === 'text' && b.text.length >= 60);
      return p ? { value: oneLine(p.text), source: home.url } : null;
    },
  );
  set('location', () => fromSchema((o) => address(asList(o.address)[0])), () => {
    for (const p of prefer('contact', 'home', 'about')) {
      const hit = p.blocks.find((b) => b.kind === 'address' && /\d/.test(b.text.replace(/\S+@\S+|\+?[\d\s().-]{8,}/g, '')));
      const lines = hit?.text.split('\n').filter((l) => !/@|^(tel|phone|email|τηλ)/i.test(l) && !/^\+?[\d\s().-]{7,}$/.test(l));
      if (lines?.length) return { value: lines.join(', ').replace(/,\s*,/g, ','), source: p.url };
    }
    return null;
  });
  set('area', () => fromSchema((o) => asList(o.areaServed).map(nameOf).filter(Boolean).join(', ')), () => say(AREA_TALK, prefer('home', 'about', 'services', 'contact')));
  set('audience', () => say(AUDIENCE_TALK, prefer('about', 'home', 'services'), 2));
  set('hours', () => fromSchema(hoursFromSchema), () => {
    for (const p of prefer('hours', 'contact', 'home', 'about')) {
      const lines = p.blocks
        .filter((b) => b.kind !== 'heading')
        .flatMap((b) => b.text.split('\n'))
        .map((l) => l.replace(/ \| /g, ': ').replace(/::/g, ':'))
        .filter((l) => l.length <= 140 && DAY.test(l) && (HOURS.test(l) || CLOSED.test(l)));
      if (lines.length) return { value: [...new Set(lines)].slice(0, 10).join('\n'), source: p.url };
    }
    return null;
  });
  set('email', ...contact(/^mailto:/i, (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)), () => fromSchema((o) => oneLine(o.email).replace(/^mailto:/i, '')), () => {
    for (const p of prefer('contact', 'home')) {
      for (const b of p.blocks) {
        const m = /[\w.+-]+@[\w-]+(\.[\w-]+)+/.exec(b.text);
        if (m) return { value: m[0], source: p.url };
      }
    }
    return null;
  });
  set('phone', () => fromSchema((o) => oneLine(o.telephone)), ...contact(/^tel:/i, (s) => (s.match(/\d/g) ?? []).length >= 6));

  function contact(scheme: RegExp, valid: (s: string) => boolean): (() => Found)[] {
    return [
      () => {
        for (const p of prefer('contact', 'home')) {
          for (const l of p.links) {
            if (!scheme.test(l.url)) continue;
            let raw = l.url.replace(scheme, '').split('?')[0];
            try {
              raw = decodeURIComponent(raw);
            } catch {
              /* use as is */
            }
            // Prefer the number as people read it, if the link text is that number.
            const digits = (s: string) => s.replace(/\D/g, '');
            const value = digits(l.text).length >= 6 && digits(raw).endsWith(digits(l.text).replace(/^0/, '')) ? l.text : raw.trim();
            if (valid(value)) return { value, source: p.url };
          }
        }
        return null;
      },
    ];
  }

  // Services: structured data, then a services/menu page, then a matching section on another page.
  const services: Row[] = [];
  const addRow = (rows: Row[], title: string, detail: string, source: string, max: number) => {
    if (!title || rows.length >= max || rows.some((r) => fold(r.title) === fold(title))) return;
    rows.push({ title, detail, source, origin: 'site' });
  };
  const readOffer = (v: unknown, source: string, depth = 0): void => {
    if (!isObj(v) || depth > 4) return;
    const kids = [v.itemListElement, v.hasMenuSection, v.hasMenuItem].flatMap(asList);
    if (kids.length) return kids.forEach((k) => readOffer(k, source, depth + 1));
    const item = isObj(v.itemOffered) ? v.itemOffered : isObj(v.item) ? v.item : v;
    const detail = [oneLine(item.description ?? v.description), priceOf(v.price ? v : (item.offers ?? null))].filter(Boolean).join(' – ');
    addRow(services, oneLine(item.name ?? v.name), detail, source, 40);
  };
  for (const { o, source } of businesses) for (const v of [o.hasOfferCatalog, o.makesOffer, o.hasMenu].flatMap(asList)) readOffer(v, source);
  for (const p of pages) for (const o of p.jsonLd) if (typesOf(o).some((t) => /^(Service|Product|Menu)$/.test(t))) readOffer(o, p.url);
  if (!services.length) {
    for (const p of pages.filter((p) => kinds.get(p) === 'services')) {
      servicesIn(p.blocks.filter((b) => b.region === 'main' && !(b.kind === 'heading' && b.level === 1))).forEach(([t, d]) => addRow(services, t, d, p.url, 40));
    }
  }
  if (!services.length) {
    for (const p of prefer('home', 'about')) {
      const main = p.blocks.filter((b) => b.region === 'main');
      const at = main.findIndex((b) => b.kind === 'heading' && b.text.length <= 60 && SERVICES_HEAD.test(b.text));
      if (at >= 0) servicesIn(section(main, at)).forEach(([t, d]) => addRow(services, t, d, p.url, 40));
      if (services.length) break;
    }
  }
  facts.services = services;

  set(
    'pricing',
    () => {
      const used = new Set(services.flatMap((s) => [fold(`${s.title} ${s.detail}`)]));
      for (const p of prefer('prices', 'services', 'home')) {
        const lines = p.blocks
          .filter((b) => b.region === 'main' && b.kind !== 'heading' && b.kind !== 'question' && PRICE.test(b.text))
          .map((b) => oneLine(b.text).replace(/ \| /g, ': '))
          .filter((l) => l.length <= 200 && !used.has(fold(l)) && !services.some((s) => s.detail && fold(s.detail) === fold(l)));
        if (lines.length) return { value: [...new Set(lines)].slice(0, 15).join('\n'), source: p.url };
      }
      return null;
    },
    () => say(PRICING_TALK, prefer('prices', 'services', 'home', 'faq'), 2),
    () => fromSchema((o) => (oneLine(o.priceRange) ? `Price range: ${oneLine(o.priceRange)}` : '')),
  );
  set(
    'booking',
    () => {
      for (const p of prefer('home', 'booking', 'contact', 'services')) {
        const hits = p.links.filter((l) => /^(https?|tel|mailto):/i.test(l.url) && l.text.length <= 50 && BOOK_TALK.test(l.text) && !socialName(l.url));
        const lines = [...new Map(hits.map((l) => [l.url, `${l.text}: ${l.url.replace(/^(tel|mailto):/i, '')}`])).values()];
        if (lines.length) return { value: lines.slice(0, 3).join('\n'), source: p.url };
      }
      return null;
    },
    () => say(BOOK_TALK, prefer('booking', 'contact', 'home', 'faq'), 2),
  );

  // FAQ
  const faq: Row[] = [];
  for (const p of pages) {
    for (const o of p.jsonLd.filter((o) => typesOf(o).includes('FAQPage'))) {
      for (const q of asList(o.mainEntity)) {
        if (!isObj(q)) continue;
        const a = asList(q.acceptedAnswer)[0];
        const answer = isObj(a) ? oneLine(String(a.text ?? '').replace(/<[^>]+>/g, ' ')) : '';
        if (answer) addRow(faq, oneLine(q.name), answer, p.url, 40);
      }
    }
  }
  for (const p of prefer('faq', 'home')) {
    const isFaqPage = kinds.get(p) === 'faq';
    const main = p.blocks.filter((b) => b.region === 'main');
    const found: [string, string][] = [];
    let faqLevel = 0;
    main.forEach((b, i) => {
      // Elsewhere, "Ready to start?" is a slogan: headings only count inside an FAQ section.
      if (b.kind === 'heading' && FAQ_HEAD.test(b.text)) faqLevel = b.level;
      else if (b.kind === 'heading' && b.level <= faqLevel) faqLevel = 0;
      const asks = b.kind === 'question' || (b.kind === 'heading' && (isFaqPage || faqLevel > 0) && /[?;]\s*$/.test(b.text));
      if (!asks) return;
      const answer: string[] = [];
      for (let j = i + 1; j < main.length && main[j].kind !== 'heading' && main[j].kind !== 'question'; j++) answer.push(oneLine(main[j].text));
      if (answer.join(' ').length >= 2) found.push([oneLine(b.text), answer.join(' ')]);
    });
    found.forEach(([q, a]) => addRow(faq, q, a, p.url, 40));
  }
  facts.faq = faq;

  // Social links: the site's own profiles, from its links and structured data.
  const social = [
    ...businesses.flatMap(({ o, source }) => asList(o.sameAs).map((u) => ({ url: oneLine(u), source }))),
    ...pages.flatMap((p) => p.links.map((l) => ({ url: l.url, source: p.url }))),
  ];
  for (const { url, source } of social) {
    const label = socialName(url);
    if (label) addRow(facts.social, label, url, source, 12);
  }

  const name = fold(facts.name.value);
  for (const p of pages.filter((p) => p !== home || pageKey(p.url) === pageKey(site.root)).slice(0, 12)) {
    const parts = p.title.split(/\s+[|–—·•-]\s+|\s*[|»]\s*/).map((s) => s.trim()).filter((s) => s && fold(s) !== name);
    const title = kinds.get(p) === 'home' ? 'Home' : parts[0] || p.h1 || new URL(p.url).pathname;
    addRow(facts.keyPages, oneLine(title), p.url, p.url, 12);
  }
  return facts;
}
