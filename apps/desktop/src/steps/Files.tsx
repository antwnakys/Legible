import { makeZip, type DiffLine, type GenerateOptions, type Health, type Output, type Platform, type Site } from '@legible/core';
import { useState } from 'preact/hooks';
import { backend } from '../backend';
import { CopyButton, Problem, Title } from '../ui';

interface Props {
  output: Output;
  site: Site;
  health: Health;
  platform: Platform;
  options: GenerateOptions;
  setOptions: (o: GenerateOptions) => void;
}

export function FilesStep({ output, site, health, platform, options, setOptions }: Props) {
  const [picked, setPicked] = useState('ai/index.md');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const file = output.files.find((f) => f.path === picked) ?? output.files[0];
  const blocked = platform.ownRobots && output.robotsDiff ? health.bots.filter((b) => !b.allowed) : [];
  const unblock = options.unblock ?? [];
  const change = (o: GenerateOptions) => {
    setSaved(false);
    setOptions({ ...options, ...o });
  };
  const toggle = (name: string, on: boolean) => {
    change({ unblock: on ? [...unblock, name] : unblock.filter((n) => n !== name) });
    setPicked('robots.txt');
  };
  const download = async () => {
    setError(null);
    try {
      const host = new URL(site.root).hostname.replace(/^www\./, '');
      if (await backend.saveZip(`legible-${host}.zip`, makeZip(output, platform, site.root))) setSaved(true);
    } catch (e) {
      setError(e);
    }
  };

  return (
    <>
      <Title lead="Look them over, then download everything in one zip. Nothing on your site changes until you add them yourself.">Your files are ready</Title>

      {blocked.length > 0 && (
        <fieldset class="card">
          <legend>Your robots.txt blocks {blocked.length === 1 ? 'an AI crawler' : `${blocked.length} AI crawlers`}. Let {blocked.length === 1 ? 'it' : 'them'} in?</legend>
          <p>If you don’t know why {blocked.length === 1 ? 'it’s' : 'they’re'} blocked, ask whoever set up your site. Anything you leave unticked stays blocked.</p>
          {blocked.map((b) => (
            <label class="tick" key={b.name}>
              <input type="checkbox" checked={unblock.includes(b.name)} onChange={(e) => toggle(b.name, e.currentTarget.checked)} />
              <span><strong>{b.name}</strong> {b.about}</span>
            </label>
          ))}
        </fieldset>
      )}

      <div class="files">
        <ul class="file-list" aria-label="Files">
          {output.files.map((f) => (
            <li key={f.path}>
              <button type="button" aria-pressed={f === file} onClick={() => setPicked(f.path)}>
                <strong>{f.path}</strong>
                <span>{f.about}</span>
              </button>
            </li>
          ))}
        </ul>
        <section class="preview" aria-label={`Preview of ${file.path}`}>
          <header>
            <h2>{file.path}</h2>
            <CopyButton text={file.text} label="Copy" />
          </header>
          {file.path === 'robots.txt' && output.robotsDiff ? <Diff lines={output.robotsDiff} isNew={site.robots.state === 'missing'} /> : <pre tabIndex={0}>{file.text}</pre>}
        </section>
      </div>
      {output.llmsNote && <p class="note">{output.llmsNote}</p>}
      {output.robotsNote && <p class="note">{output.robotsNote}</p>}

      <fieldset class="card">
        <legend>Extras</legend>
        <label class="tick">
          <input type="checkbox" disabled={!platform.plainFiles} checked={!!options.fullText && platform.plainFiles} onChange={(e) => change({ fullText: e.currentTarget.checked })} />
          <span><strong>Full text of my site</strong> Adds llms-full.txt and a plain copy of each page. {platform.plainFiles ? 'Remember to update them when your pages change.' : `${platform.name} can’t host these.`}</span>
        </label>
        <label class="tick">
          <input type="checkbox" disabled={!platform.plainFiles} checked={!!options.snippet && platform.plainFiles} onChange={(e) => change({ snippet: e.currentTarget.checked })} />
          <span><strong>A line for your page’s &lt;head&gt;</strong> Optional: everything works without it. It tells tools that a plain-text version of your facts exists.</span>
        </label>
        {output.snippet && <div class="snippet"><code>{output.snippet}</code><CopyButton text={output.snippet} label="Copy" /></div>}
      </fieldset>

      <div class="buttons">
        <button type="button" class="primary" onClick={download}>Download zip</button>
        <span aria-live="polite">{saved && 'Saved. Next, see how to add the files to your site.'}</span>
      </div>
      <Problem error={error} />

      <details class="why">
        <summary>Why no hidden text or tricks?</summary>
        <p>Your files say the same things your visitors can read. Showing AI tools something different (cloaking), hiding text or repeating keywords can get a site penalised or removed by search engines. It’s also unfair to your customers. So Legible doesn’t do it.</p>
      </details>
    </>
  );
}

function Diff({ lines, isNew }: { lines: DiffLine[]; isNew: boolean }) {
  const side = (skip: DiffLine['type'], sign: string, word: string) =>
    lines.map((l, i) => {
      if (l.type === skip) return <div key={i} class="gap" aria-hidden="true">{' '}</div>;
      const changed = l.type !== 'same';
      return (
        <div key={i} class={changed ? l.type : ''}>
          <span class="sign" aria-label={changed ? word : undefined}>{changed ? sign : ' '}</span>{l.text || ' '}
        </div>
      );
    });
  return (
    <div class="diff" tabIndex={0}>
      <section aria-label="Before"><h3>Before</h3>{isNew ? <p>You don’t have a robots.txt yet.</p> : side('add', '−', 'Removed: ')}</section>
      <section aria-label="After"><h3>After</h3>{side('remove', '+', 'Added: ')}</section>
    </div>
  );
}
