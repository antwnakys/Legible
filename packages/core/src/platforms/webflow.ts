import { check, factsAsPage } from './shared';
import type { Platform } from './types';

export const webflow: Platform = {
  id: 'webflow',
  name: 'Webflow',
  rootFiles: 'partly',
  summary: 'Webflow has settings for llms.txt and robots.txt. Your facts go on a normal page.',
  factsPath: 'ai',
  plainFiles: false,
  ownRobots: true,
  detect: (c) => /webflow/i.test(c.generator) || /data-wf-(site|page)=/.test(c.html) || /\.webflow\.io$/i.test(c.host),
  steps: (root) => [
    factsAsPage(`${root}ai`, ['In the Designer, add a page called “Facts” and set its slug to “ai”.', 'Add a Rich Text element.'], 'Webflow can’t host the plain version of this page, so it will have your site’s design. That’s fine.'),
    {
      title: 'Upload llms.txt',
      file: 'llms.txt',
      todo: ['Go to Site settings, then SEO, then “LLMs.txt”.', 'Click “Upload file”, choose llms.txt from your download and click “Save changes”.', 'Publish your site.'],
      note: 'The file must be smaller than 100 KB. Yours normally will be.',
    },
    {
      title: 'Update robots.txt',
      file: 'robots.txt',
      todo: ['Go to Site settings, then SEO, then “Indexing”.', 'Paste your robots.txt text in, save and publish.'],
      note: 'Webflow can add the Sitemap line by itself. If it does, remove that line from the text you paste.',
    },
    check,
  ],
  help: [
    { label: 'Webflow: upload an llms.txt file', url: 'https://help.webflow.com/hc/en-us/articles/43240104183315-Upload-an-llms-txt-file-to-your-site' },
    { label: 'Webflow: robots.txt rules', url: 'https://help.webflow.com/hc/en-us/articles/41954080897683-Set-robots-txt-rules' },
  ],
};
