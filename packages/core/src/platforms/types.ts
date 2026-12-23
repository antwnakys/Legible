export type PlatformId =
  | 'wix' | 'squarespace' | 'shopify' | 'webflow' | 'wordpress-com' | 'wordpress'
  | 'github-pages' | 'netlify' | 'vercel' | 'other';

export interface Clue {
  host: string;
  headers: Record<string, string>;
  generator: string;
  html: string;
}

export interface InstallStep {
  title: string;
  /** Plain sentences, shown as a numbered list. */
  todo: string[];
  /** The generated file this step uses: the app shows a Copy button for it. */
  file?: 'llms.txt' | 'robots.txt' | 'ai/index.md' | 'llms-full.txt';
  /** An honest limit, or a warning. */
  note?: string;
  optional?: boolean;
}

/** yes = exactly as planned; partly = the closest option; no = not possible. */
export type Support = 'yes' | 'partly' | 'no';

export interface Platform {
  id: PlatformId;
  name: string;
  /** Can files be added at the top level of the site? One sentence. */
  rootFiles: Support;
  summary: string;
  /** Where the facts page can live, relative to the site root. */
  factsPath: string;
  /** Can the site serve plain files such as /ai/index.md? If not, nothing links to them. */
  plainFiles: boolean;
  /** Can the owner replace robots.txt? */
  ownRobots: boolean;
  detect(c: Clue): boolean;
  /** root always ends in "/". */
  steps(root: string): InstallStep[];
  /** The platform's own instructions. */
  help: { label: string; url: string }[];
}
