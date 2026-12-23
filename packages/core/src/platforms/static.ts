import { check, uploadFolder } from './shared';
import type { Platform } from './types';

export const githubPages: Platform = {
  id: 'github-pages',
  name: 'GitHub Pages',
  rootFiles: 'yes',
  summary: 'You can add every file. Sites that live in a folder (name.github.io/project) can’t change robots.txt, because it belongs to the main address.',
  factsPath: 'ai/',
  plainFiles: true,
  ownRobots: true,
  detect: (c) => /\.github\.io$/i.test(c.host) || /^github\.com$/i.test(c.headers.server ?? ''),
  steps: (root) => {
    const inFolder = new URL(root).pathname !== '/';
    const steps = uploadFolder(
      [
        'Open your site’s repository on github.com and go to the folder your site is published from (often the top level, or “docs”).',
        'Click “Add file”, then “Upload files”, and drag in everything from “upload-to-your-site”.',
        'Click “Commit changes”. The site updates in a minute or two.',
      ],
      root,
    );
    if (!inFolder) return steps;
    return steps.map((s) =>
      s.title.startsWith('Replace robots')
        ? {
            title: 'robots.txt: not possible for this address',
            todo: ['There is nothing to do here, and there is no robots.txt in your download.'],
            note: `AI tools only read robots.txt at ${new URL(root).origin}/robots.txt. Only the owner of that main site can change it.`,
          }
        : s,
    );
  },
  help: [{ label: 'GitHub: adding a file', url: 'https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository' }],
};

export const netlify: Platform = {
  id: 'netlify',
  name: 'Netlify',
  rootFiles: 'yes',
  summary: 'You can add every file.',
  factsPath: 'ai/',
  plainFiles: true,
  ownRobots: true,
  detect: (c) => /netlify/i.test(c.headers.server ?? '') || 'x-nf-request-id' in c.headers || /\.netlify\.app$/i.test(c.host),
  steps: (root) =>
    uploadFolder(
      [
        'If your site’s files are in a repository (GitHub, GitLab), add everything from “upload-to-your-site” to the folder that gets published. In many projects that’s “public” or “static”.',
        'If you drag and drop your site into Netlify, copy the files into your site folder first, then drag the whole folder in again.',
      ],
      root,
    ),
  help: [{ label: 'Netlify: creating deploys', url: 'https://docs.netlify.com/site-deploys/create-deploys/' }],
};

export const vercel: Platform = {
  id: 'vercel',
  name: 'Vercel',
  rootFiles: 'yes',
  summary: 'You can add every file.',
  factsPath: 'ai/',
  plainFiles: true,
  ownRobots: true,
  detect: (c) => /vercel/i.test(c.headers.server ?? '') || 'x-vercel-id' in c.headers || /\.vercel\.app$/i.test(c.host),
  steps: (root) =>
    uploadFolder(
      [
        'Open your project’s repository and add everything from “upload-to-your-site” to the “public” folder. If there is no “public” folder, use the top level.',
        'Save (commit) the change. Vercel publishes it by itself.',
        'If someone else built your site, send them the zip. It’s a five-minute job.',
      ],
      root,
    ),
  help: [{ label: 'Vercel documentation', url: 'https://vercel.com/docs' }],
};

export const otherHost: Platform = {
  id: 'other',
  name: 'Another host, or not sure',
  rootFiles: 'yes',
  summary: 'If you can upload files to your web hosting, everything works.',
  factsPath: 'ai/',
  plainFiles: true,
  ownRobots: true,
  detect: () => false,
  steps: (root) => [
    ...uploadFolder(
      [
        'Sign in to your web hosting and open its File Manager (cPanel, Plesk and most hosts have one).',
        'Open the folder that holds your site, often called “public_html”, “www” or “htdocs”.',
        'Upload everything from “upload-to-your-site” there, keeping the “ai” folder as it is.',
      ],
      root,
    ).filter((s) => s !== check),
    {
      title: 'No File Manager?',
      todo: ['Your site may be on a website builder. Pick it from the list above, or send the zip to whoever looks after your site.'],
      optional: true,
    },
    check,
  ],
  help: [],
};
