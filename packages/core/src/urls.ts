import { LegibleError } from './types';

/** Turn what a person types ("mycafe.com") into an address. */
export function parseSiteInput(input: string): { url: URL; schemeGiven: boolean } {
  const raw = input.trim();
  const schemeGiven = /^https?:\/\//i.test(raw);
  if (!raw || /\s/.test(raw) || (!schemeGiven && /^[a-z][\w+.-]*:(?!\d)/i.test(raw))) {
    throw new LegibleError('That doesn’t look like a website address. Try something like mycafe.com');
  }
  let url: URL;
  try {
    url = new URL(schemeGiven ? raw : `https://${raw}`);
  } catch {
    throw new LegibleError('That doesn’t look like a website address. Try something like mycafe.com');
  }
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') {
    throw new LegibleError('The address needs an ending, like .com or .gr');
  }
  if (url.username || url.password) throw new LegibleError('Please enter the address without a username or password.');
  url.hash = '';
  return { url, schemeGiven };
}

const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, '');
export const sameSite = (a: URL, b: URL): boolean => bareHost(a.hostname) === bareHost(b.hostname) && a.port === b.port;

/** Domain root, except for GitHub/GitLab project sites, which live in a folder. */
export function siteRoot(url: URL): string {
  if (/\.(github|gitlab)\.io$/i.test(url.hostname)) {
    const first = url.pathname.split('/').filter(Boolean)[0];
    if (first && !/\.\w+$/.test(first)) return `${url.origin}/${first}/`;
  }
  return `${url.origin}/`;
}

/** One key per page, so /about, /about/ and /about/index.html are read once. */
export function pageKey(url: string): string {
  const u = new URL(url);
  const path = u.pathname.replace(/\/index\.(html?|php)$/i, '/').replace(/\/+$/, '') || '/';
  return bareHost(u.hostname) + (u.port ? `:${u.port}` : '') + path + u.search;
}

const NOT_A_PAGE =
  /\.(jpe?g|png|gif|webp|avif|svg|ico|bmp|tiff?|pdf|docx?|xlsx?|pptx?|zip|gz|rar|7z|dmg|exe|apk|mp[34]|m4[av]|mov|avi|webm|wav|ogg|css|js|mjs|json|xml|rss|atom|txt|md|woff2?|ttf|eot|ics|vcf)$/i;
const NOT_CONTENT =
  /\/(wp-admin|wp-login|wp-json|cart|basket|checkout|account|my-account|login|logout|signin|signup|register|search|feed|cdn-cgi)(\/|$|\.php)/i;

export const looksLikePage = (u: URL): boolean =>
  /^https?:$/.test(u.protocol) && !NOT_A_PAGE.test(u.pathname) && !NOT_CONTENT.test(u.pathname);

export type PageKind = 'home' | 'about' | 'services' | 'prices' | 'contact' | 'hours' | 'booking' | 'faq' | 'legal' | 'article' | 'other';

const KINDS: [PageKind, RegExp][] = [
  ['article', /(^|\/)(blog|news|posts?|articles?|tag|category|author|press|events?|\d{4}\/\d{2})(\/|$)/],
  ['legal', /privacy|cookie|terms|legal|impressum|disclaimer|gdpr|aporrit|oroi-/],
  ['faq', /faq|frequently|questions|erotiseis|συχνες/],
  ['prices', /pric(e|ing)|rates|fees|times-?katalogos|timokatalogos|τιμ(ες|οκαταλογος)/],
  ['hours', /hours|opening|orario|ωραριο/],
  ['booking', /(^|\/|-)(book|booking|bookings|reserve|reservations?|appointments?|order|kratis\w*)(\/|-|$)|κρατησ|ραντεβου/],
  ['services', /services?|products?|menu|treatments|classes|courses|what-we-do|collections?|shop|store|ypiresies|υπηρεσιες|προιοντα|μενου/],
  ['contact', /contact|find-us|location|visit|epikoinonia|επικοινωνια/],
  ['about', /about|who-we-are|our-story|team|company|sxetika|σχετικα|ποιοι-ειμαστε/],
];

export function pageKind(url: string, root: string): PageKind {
  if (pageKey(url) === pageKey(root)) return 'home';
  let path = new URL(url).pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    /* keep the raw path */
  }
  path = path.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  return KINDS.find(([, re]) => re.test(path))?.[0] ?? 'other';
}

/** Lower is more useful. Used to decide what to read first when there is a page limit. */
export function pageRank(url: string, root: string): number {
  const order: PageKind[] = ['home', 'about', 'services', 'prices', 'contact', 'hours', 'booking', 'faq', 'other', 'legal', 'article'];
  const depth = new URL(url).pathname.split('/').filter(Boolean).length;
  return order.indexOf(pageKind(url, root)) + depth * 2;
}
