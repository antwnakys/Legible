import { check, factsAsPage } from './shared';
import type { Platform } from './types';

export const squarespace: Platform = {
  id: 'squarespace',
  name: 'Squarespace',
  rootFiles: 'partly',
  summary: 'Newer Squarespace sites (version 7.1) have a setting for llms.txt. You can’t edit robots.txt, only switch AI crawlers on or off.',
  factsPath: 'ai',
  plainFiles: false,
  ownRobots: false,
  detect: (c) => /squarespace/i.test(c.generator) || /squarespace/i.test(c.headers.server ?? '') || /static1?\.squarespace\.com|squarespace-cdn\.com/.test(c.html),
  steps: (root) => [
    factsAsPage(`${root}ai`, ['Add a blank page called “Facts”. Put it under “Not Linked” if you don’t want it in your menu.', 'In the page’s settings, set its address (URL slug) to “ai”.'], 'Squarespace can’t host the plain version of this page, so it will have your site’s design. That’s fine.'),
    {
      title: 'Add llms.txt',
      file: 'llms.txt',
      todo: ['Open the “SEO/AI Visibility” panel, then “SEO Settings”, then the “llms.txt” tab.', 'Paste in your text and save.'],
      note: 'This setting is for version 7.1 sites. If you don’t see it, your site is probably on 7.0, which has no built-in way to add this file.',
    },
    {
      title: 'Make sure AI crawlers are allowed',
      todo: ['Go to Settings, then “Crawlers”.', 'Leave “Block known artificial intelligence crawlers” unticked.'],
      note: 'Squarespace writes robots.txt for you, so there is no robots.txt in your download.',
    },
    check,
  ],
  help: [
    { label: 'Squarespace: create an llms.txt file', url: 'https://support.squarespace.com/hc/en-us/articles/47434125611277' },
    { label: 'Squarespace: the AI crawlers setting', url: 'https://support.squarespace.com/hc/en-us/articles/360022347072-Request-that-AI-models-exclude-your-site' },
  ],
};
