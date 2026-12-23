import type { InstallStep } from './types';

/** For website builders that can't hold a folder of files: make a normal page instead. */
export function factsAsPage(address: string, how: string[], note: string): InstallStep {
  return {
    title: 'Add your facts as a normal page',
    file: 'ai/index.md',
    todo: [...how, 'Copy your facts with the button below, paste them in, and tidy up the headings.', `Publish, then open ${address} to see it.`],
    note,
  };
}

export const check: InstallStep = {
  title: 'Check that it worked',
  todo: ['Wait a few minutes, then press “Check again” in Legible.'],
  note: 'Some sites keep an old copy for a while. If nothing changed, clear your site’s cache or try again tomorrow.',
};

/** Files at the top level: the full set works. */
export function uploadFolder(where: string[], root: string): InstallStep[] {
  return [
    {
      title: 'Unzip the download',
      todo: ['Open the zip you downloaded. Inside is a folder called “upload-to-your-site”.', 'You need what’s inside that folder, not the folder itself.'],
    },
    { title: 'Add the files to your site', todo: where },
    {
      title: 'Replace robots.txt last',
      todo: ['Keep a copy of your current robots.txt, if you have one.', 'Put the new one in its place. It has all your old rules, plus the new lines.'],
      note: 'If you changed robots.txt after Legible read your site, run Legible again first so nothing is lost.',
    },
    { title: 'Open the pages yourself', todo: [`Visit ${root}llms.txt and ${root}ai/ in your browser. You should see your facts.`] },
    check,
  ];
}
