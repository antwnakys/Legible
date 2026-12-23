import type { Health, Output, Platform, PlatformId, Site } from '@legible/core';
import type { Reading } from '../App';
import { PlatformPicker } from '../PlatformPicker';
import { CopyButton, Problem, StatusBadge, Title, WebLink } from '../ui';

interface Props {
  output: Output;
  site: Site;
  health: Health;
  platform: Platform;
  setPlatform: (id: PlatformId) => void;
  recheck: Health | null;
  reading: Reading | null;
  error: unknown;
  checkAgain: () => void;
  stop: () => void;
}

export function InstallStep(p: Props) {
  const { platform, output, site, health, recheck } = p;
  return (
    <>
      <Title lead="Follow these steps in your own time. The zip has a copy of them too.">Add the files to your site</Title>
      <section class="card platform">
        <PlatformPicker platform={platform} detected={health.platform} setPlatform={p.setPlatform} />
      </section>
      {output.llmsNote && <p class="note">{output.llmsNote}</p>}
      <ol class="install">
        {platform.steps(site.root).map((s) => {
          const file = s.file && output.files.find((f) => f.path === s.file);
          return (
            <li key={s.title}>
              <h2>{s.title}{s.optional && <span class="tag">Optional</span>}</h2>
              <ul>{s.todo.map((t) => <li key={t}>{t}</li>)}</ul>
              {file && <CopyButton text={file.text} label={s.file === 'ai/index.md' ? 'Copy your facts' : `Copy ${s.file}`} />}
              {s.note && <p class="note">{s.note}</p>}
            </li>
          );
        })}
      </ol>
      {platform.help.length > 0 && (
        <p>Menus change. If something looks different, see {platform.help.map((h, i) => <span key={h.url}>{i > 0 && (i === platform.help.length - 1 ? ' and ' : ', ')}<WebLink url={h.url}>{h.label}</WebLink></span>)}.</p>
      )}
      <p>Is your platform missing, or are these steps wrong? <WebLink url="https://github.com/antwnakys/Legible/issues/new/choose">Tell us on GitHub</WebLink>.</p>

      <section class="card again">
        <h2>Done? Check your live site</h2>
        <div class="buttons">
          {p.reading ? <button type="button" onClick={p.stop}>Stop</button> : <button type="button" class="primary" onClick={p.checkAgain}>Check again</button>}
          <span aria-live="polite">{p.reading ? `Reading page ${Math.max(1, p.reading.read)} of ${p.reading.total}` : recheck?.summary}</span>
        </div>
        <Problem error={p.error} />
        {recheck && !p.reading && (
          <table>
            <thead><tr><th scope="col">Check</th><th scope="col">Before</th><th scope="col">Now</th></tr></thead>
            <tbody>
              {recheck.checks.map((c) => {
                const before = health.checks.find((b) => b.id === c.id);
                return (
                  <tr key={c.id}>
                    <th scope="row">{c.title}</th>
                    <td>{before ? <StatusBadge status={before.status} /> : '–'}</td>
                    <td><StatusBadge status={c.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
