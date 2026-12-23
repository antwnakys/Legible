import { check, factsAsPage } from './shared';
import type { Platform } from './types';

export const shopify: Platform = {
  id: 'shopify',
  name: 'Shopify',
  rootFiles: 'partly',
  summary: 'Shopify makes llms.txt and robots.txt itself. You can replace llms.txt with a small theme file. Your facts go on a normal page.',
  factsPath: 'pages/ai',
  plainFiles: false,
  ownRobots: false,
  detect: (c) => 'x-shopid' in c.headers || 'x-shopify-stage' in c.headers || /cdn\.shopify\.com|Shopify\.theme/.test(c.html) || /\.myshopify\.com$/i.test(c.host),
  steps: (root) => [
    factsAsPage(
      `${root}pages/ai`,
      ['In your Shopify admin, go to Online Store, then Pages, and add a page called “Facts”.', 'Edit its search engine listing and set the address (URL handle) to “ai”.'],
      'Shopify puts every page under /pages/, so yours will be /pages/ai rather than /ai/. The files in your download already use that address.',
    ),
    {
      title: 'Replace llms.txt',
      file: 'llms.txt',
      todo: [
        'Go to Online Store, then Themes. Next to your theme, open the “…” menu and duplicate the theme first, as a backup.',
        'Open the “…” menu again and choose “Edit code”.',
        'In the “templates” folder, add a new file called exactly llms.txt.liquid',
        'Paste in your text and save.',
      ],
      note: 'This file belongs to your theme. If you change themes, add it again.',
    },
    {
      title: 'Leave robots.txt alone, unless the health check showed a blocked crawler',
      todo: ['If a crawler is blocked, look for robots.txt.liquid in the same “templates” folder. Someone added it on purpose, so ask them to lift the block.'],
      note: 'Shopify keeps its own robots.txt up to date. Replacing it with a fixed copy means you’d miss those updates, so we don’t suggest it.',
    },
    check,
  ],
  help: [
    { label: 'Shopify: the llms.txt.liquid template', url: 'https://shopify.dev/docs/storefronts/themes/architecture/templates/llms-txt-liquid' },
    { label: 'Shopify: editing robots.txt', url: 'https://shopify.dev/docs/storefronts/themes/seo/robots-txt' },
  ],
};
