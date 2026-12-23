import type { Health, Platform, PlatformId, Site } from '@legible/core';
import { PlatformPicker } from '../PlatformPicker';
import { StatusBadge, Title } from '../ui';

export function HealthStep({ health, site, platform, setPlatform }: { health: Health; site: Site; platform: Platform; setPlatform: (id: PlatformId) => void }) {
  const n = site.pages.length;
  return (
    <>
      <Title lead={`We read ${n} ${n === 1 ? 'page' : 'pages'} of ${new URL(site.root).hostname}.`}>{health.summary}</Title>
      {site.notes.length > 0 && <ul class="notes">{site.notes.map((t) => <li key={t}>{t}</li>)}</ul>}
      <ul class="checks">
        {health.checks.map((c) => (
          <li key={c.id} class="card">
            <StatusBadge status={c.status} />
            <div>
              <h2>{c.title}</h2>
              <p>{c.found}</p>
              <details>
                <summary>Why it matters</summary>
                <p>{c.why}</p>
              </details>
              {c.id === 'crawlers' && health.botsKnown && (
                <details>
                  <summary>See each crawler</summary>
                  <table>
                    <thead><tr><th scope="col">Crawler</th><th scope="col">What it does</th><th scope="col">Now</th></tr></thead>
                    <tbody>
                      {health.bots.map((b) => (
                        <tr key={b.name}>
                          <th scope="row">{b.name}<span>{b.owner}</span></th>
                          <td>{b.about}</td>
                          <td class={b.allowed ? 'yes' : 'no'}>{b.allowed ? 'Allowed' : 'Blocked'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {health.bots.some((b) => !b.allowed) && <p class="hint">You choose who to let in at step 4. Nothing changes unless you say so.</p>}
                </details>
              )}
            </div>
          </li>
        ))}
      </ul>
      <section class="card platform">
        <PlatformPicker platform={platform} detected={health.platform} setPlatform={setPlatform} />
      </section>
    </>
  );
}
