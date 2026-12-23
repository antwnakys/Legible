import { check, factsAsPage } from './shared';
import type { Platform } from './types';

export const wix: Platform = {
  id: 'wix',
  name: 'Wix',
  rootFiles: 'partly',
  summary: 'Wix has its own editors for llms.txt and robots.txt, but you can’t upload other files to the top level. Your facts go on a normal page.',
  factsPath: 'ai',
  plainFiles: false,
  ownRobots: true,
  detect: (c) => /wix\.com/i.test(c.generator) || 'x-wix-request-id' in c.headers || /static\.(wixstatic|parastorage)\.com/.test(c.html),
  steps: (root) => [
    factsAsPage(`${root}ai`, ['In the Wix editor, add a blank page called “Facts”.', 'In the page’s SEO settings, set its address (URL slug) to “ai”.'], 'Wix can’t host the plain version of this page, so it will have your site’s design. That’s fine.'),
    {
      title: 'Update llms.txt',
      file: 'llms.txt',
      todo: [
        'In your site’s dashboard, go to “SEO & GEO”. Under “Tools and settings”, choose “Go to llms.txt”.',
        'Open “More Actions”, choose “Edit file” and confirm.',
        'Replace the text with yours and save.',
      ],
      note: 'Wix writes this file by itself. Once you edit it, Wix stops updating it, so repeat this when your facts change. You can reset it at any time.',
    },
    {
      title: 'Update robots.txt, only if the health check showed a blocked crawler',
      file: 'robots.txt',
      optional: true,
      todo: ['In “SEO & GEO”, under “Tools and settings”, open “Robots.txt Editor”.', 'Keep a copy of the current text, paste in yours and save.'],
      note: 'Wix calls this an advanced feature. “Reset to Default” undoes it.',
    },
    check,
  ],
  help: [
    { label: 'Wix: your site’s llms.txt file', url: 'https://support.wix.com/en/article/understanding-your-sites-llms-txt-file' },
    { label: 'Wix: editing robots.txt', url: 'https://support.wix.com/en/article/editing-your-sites-robotstxt-file' },
  ],
};
