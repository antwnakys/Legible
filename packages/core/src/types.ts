/** The only way the core touches the network. The app and the CLI each supply one. */
export interface FetchResult {
  /** Address after redirects. */
  url: string;
  status: number;
  /** Lower-case header names. */
  headers: Record<string, string>;
  body: Uint8Array;
}
export type Fetcher = (url: string, signal?: AbortSignal) => Promise<FetchResult>;

export interface Link {
  url: string;
  text: string;
}

export type BlockKind = 'heading' | 'question' | 'text' | 'item' | 'row' | 'address';
export interface Block {
  kind: BlockKind;
  /** 1-6 for headings, 0 otherwise. */
  level: number;
  /** Plain text. Line breaks are kept. */
  text: string;
  /** The same text with Markdown links. */
  md: string;
  region: 'main' | 'edge';
}

export interface Page {
  url: string;
  title: string;
  h1: string;
  description: string;
  siteName: string;
  lang: string;
  generator: string;
  noindex: boolean;
  nofollow: boolean;
  links: Link[];
  jsonLd: Record<string, unknown>[];
  /** Microdata or RDFa was found (we detect it, but only read facts from JSON-LD). */
  otherStructuredData: boolean;
  blocks: Block[];
  wordCount: number;
  /** Almost no text, but scripts are present. */
  needsJavaScript: boolean;
  markdown: string;
  /** Raw markup, kept only for the home page, for platform detection. */
  html?: string;
}

export interface TextFile {
  /** missing = the site answered "not found"; unreadable = blocked, broken or timed out. */
  state: 'found' | 'missing' | 'unreadable';
  url: string;
  text: string;
}

export interface Site {
  /** Always ends in "/". Usually the domain root; for GitHub project sites, the project folder. */
  root: string;
  origin: string;
  pages: Page[];
  headers: Record<string, string>;
  robots: TextFile;
  llms: TextFile;
  factsPage: TextFile;
  sitemaps: string[];
  /** Plain-English remarks about the crawl ("Stopped at 50 pages"). */
  notes: string[];
}

export type Status = 'good' | 'warn' | 'bad' | 'info';

export class LegibleError extends Error {}
