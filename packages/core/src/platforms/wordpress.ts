import { check, factsAsPage, uploadFolder } from './shared';
import type { Platform } from './types';

export const wordpress: Platform = {
  id: 'wordpress',
  name: 'WordPress',
  rootFiles: 'yes',
  summary: 'You can add every file through your web hosting. Without hosting access, a plugin and a normal page get you most of the way.',
  factsPath: 'ai/',
  plainFiles: true,
  ownRobots: true,
  detect: (c) => /^wordpress/i.test(c.generator) || /\/wp-(content|includes)\//.test(c.html) || /\/wp-json\//.test(c.headers.link ?? ''),
  steps: (root) => [
    ...uploadFolder(
      [
        'Sign in to your web hosting (the company you pay for the website, not the WordPress dashboard) and open its File Manager.',
        'Open the folder that contains “wp-content”. It’s often called “public_html”.',
        'Upload everything from “upload-to-your-site” there, next to “wp-content”. Keep the “ai” folder as it is.',
      ],
      root,
    ).filter((s) => s !== check),
    {
      title: 'No hosting access? Use WordPress itself',
      optional: true,
      file: 'ai/index.md',
      todo: [
        'In your WordPress dashboard, add a page called “Facts”, set its address (slug) to “ai”, and paste your facts in.',
        'Many SEO plugins can edit robots.txt and create an llms.txt. Look in the settings of the one you already use before adding another.',
      ],
      note: 'If a plugin already makes llms.txt or robots.txt, use only one of the two. A real file on your hosting normally wins over the plugin’s version.',
    },
    check,
  ],
  help: [{ label: 'WordPress documentation', url: 'https://wordpress.org/documentation/' }],
};

export const wordpressCom: Platform = {
  id: 'wordpress-com',
  name: 'WordPress.com',
  rootFiles: 'partly',
  summary: 'Whether you can upload files or add plugins depends on your WordPress.com plan. A normal page works on every plan.',
  factsPath: 'ai/',
  plainFiles: false,
  ownRobots: false,
  detect: (c) => /\.wordpress\.com$/i.test(c.host) || (/wordpress\.com/i.test(c.generator) && /wordpress/i.test(c.generator)),
  steps: (root) => [
    factsAsPage(`${root}ai/`, ['In your dashboard, go to Pages and add a new page called “Facts”.', 'Set its address (slug) to “ai”.'], 'The page will use your theme’s design. That’s fine: the facts are what matters.'),
    {
      title: 'llms.txt and robots.txt',
      todo: ['If your plan allows plugins or file access, follow the steps for “WordPress” instead: pick it from the list above.', 'If not, skip this. Your facts page still helps.'],
      note: 'Without plugins or file access, WordPress.com doesn’t let you add these files.',
    },
    check,
  ],
  help: [{ label: 'WordPress.com support', url: 'https://wordpress.com/support/' }],
};
