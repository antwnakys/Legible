import type { Reading } from '../App';
import { Problem, Title, WebLink } from '../ui';

interface Props {
  address: string;
  setAddress: (s: string) => void;
  limit: number;
  setLimit: (n: number) => void;
  reading: Reading | null;
  error: unknown;
  edited: boolean;
  start: () => void;
  stop: () => void;
}

export function WebsiteStep(p: Props) {
  return (
    <>
      <Title lead="Enter your address. Legible reads your site, shows what AI tools can and can’t see, and makes the files that help them.">
        Can AI tools <mark>read your website?</mark>
      </Title>
      <form
        class="address"
        onSubmit={(e) => {
          e.preventDefault();
          if (!p.reading) p.start();
        }}
      >
        <label for="address">Your website</label>
        <div class="address-row">
          <input
            id="address"
            type="text"
            inputMode="url"
            autocomplete="url"
            autocapitalize="off"
            spellcheck={false}
            placeholder="mycafe.com"
            value={p.address}
            readOnly={!!p.reading}
            aria-describedby="promise"
            onInput={(e) => p.setAddress(e.currentTarget.value)}
          />
          {p.reading ? (
            <button type="button" onClick={p.stop}>Stop</button>
          ) : (
            <button type="submit" class="primary" disabled={!p.address.trim()}>Read my site</button>
          )}
        </div>
        <p id="promise" class="hint">We only read your site. We never change it.</p>
        {p.edited && !p.reading && <p class="hint">Reading again replaces the facts you’ve checked so far.</p>}
        <Problem error={p.error} />
        {p.reading ? (
          <div class="reading">
            <progress max={p.reading.total} value={p.reading.read} aria-label="Reading your site" />
            <p aria-live="polite">Reading page {Math.max(1, p.reading.read)} of {p.reading.total}</p>
            <p class="hint url">{p.reading.url}</p>
          </div>
        ) : (
          <details>
            <summary>Options</summary>
            <label for="limit">Most pages to read</label>
            <input id="limit" type="number" min={1} max={500} value={p.limit} onChange={(e) => p.setLimit(Math.min(500, Math.max(1, Math.round(Number(e.currentTarget.value)) || 50)))} />
            <p class="hint">50 is plenty for most small businesses. The most useful pages are read first.</p>
          </details>
        )}
      </form>
      <ul class="promises">
        <li><strong>Private.</strong> No account and no tracking. Legible only contacts your website.</li>
        <li><strong>Honest.</strong> The same facts for people and AI tools. Nothing invented, nothing hidden.</li>
        <li><strong>No promises.</strong> Nobody can make an AI tool recommend you. This makes your site easy to read correctly.</li>
      </ul>
      <p class="credit">Made by Antonis Sigalas. Free and open source on <WebLink url="https://github.com/antwnakys/Legible">GitHub</WebLink>.</p>
    </>
  );
}
