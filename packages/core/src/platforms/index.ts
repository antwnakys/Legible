import type { Site } from '../types';
import { shopify } from './shopify';
import { squarespace } from './squarespace';
import { githubPages, netlify, otherHost, vercel } from './static';
import { webflow } from './webflow';
import { wix } from './wix';
import { wordpress, wordpressCom } from './wordpress';
import type { Platform } from './types';

export type { InstallStep, Platform, PlatformId, Support } from './types';

/** Order matters: a WordPress site behind Netlify is still WordPress. */
export const PLATFORMS: Platform[] = [wix, squarespace, shopify, webflow, wordpressCom, wordpress, githubPages, netlify, vercel, otherHost];

export function detectPlatform(site: Pick<Site, 'headers' | 'pages' | 'root'>): Platform {
  const home = site.pages[0];
  const clue = {
    host: new URL(site.root).hostname,
    headers: site.headers,
    generator: home?.generator ?? '',
    html: home?.html ?? '',
  };
  return PLATFORMS.find((p) => p.detect(clue)) ?? otherHost;
}

export const platformById = (id: string): Platform => PLATFORMS.find((p) => p.id === id) ?? otherHost;
