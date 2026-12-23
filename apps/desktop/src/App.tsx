import { crawl, extractFacts, generate, healthCheck, platformById, type Facts, type GenerateOptions, type Health, type PlatformId, type Site } from '@legible/core';
import { useMemo, useRef, useState } from 'preact/hooks';
import { backend } from './backend';
import { FactsStep } from './steps/Facts';
import { FilesStep } from './steps/Files';
import { HealthStep } from './steps/Health';
import { InstallStep } from './steps/Install';
import { WebsiteStep } from './steps/Website';

const STEPS = ['Your website', 'Health check', 'Your facts', 'Your files', 'Install'];

export interface Reading {
  read: number;
  total: number;
  url: string;
}

export function App() {
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [address, setAddress] = useState('');
  const [limit, setLimit] = useState(50);
  const [site, setSite] = useState<Site | null>(null);
  const [facts, setFacts] = useState<Facts | null>(null);
  const [platformId, setPlatformId] = useState<PlatformId>('other');
  const [options, setOptions] = useState<GenerateOptions>({ fullText: false, snippet: false, unblock: [] });
  const [reading, setReading] = useState<Reading | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [recheck, setRecheck] = useState<Health | null>(null);
  const stop = useRef<AbortController | null>(null);
  const page = useRef<HTMLElement>(null);

  const health = useMemo(() => (site ? healthCheck(site) : null), [site]);
  const platform = platformById(platformId);
  const output = useMemo(() => (site && facts ? generate(site, facts, platform, options) : null), [site, facts, platform, options]);

  const go = (n: number) => {
    setError(null);
    setStep(n);
    setFurthest((f) => Math.max(f, n));
    page.current?.scrollTo(0, 0);
  };

  const read = async (target: string, pages: number) => {
    stop.current = new AbortController();
    setError(null);
    setReading({ read: 0, total: 1, url: target });
    try {
      return await crawl(target, { fetch: backend.fetch, delayMs: backend.delayMs, limit: pages, signal: stop.current.signal, onProgress: setReading });
    } catch (e) {
      if (!stop.current.signal.aborted) setError(e);
      return null;
    } finally {
      setReading(null);
    }
  };

  const start = async () => {
    const result = await read(address, limit);
    if (!result) return;
    setSite(result);
    setFacts(extractFacts(result));
    setPlatformId(healthCheck(result).platform.id);
    setOptions({ fullText: false, snippet: false, unblock: [] });
    setRecheck(null);
    setFurthest(1);
    go(1);
  };

  const checkAgain = async () => {
    const result = await read(site!.root, 10);
    if (result) setRecheck(healthCheck(result));
  };

  const busy = !!reading;
  return (
    <div class="app">
      <nav class="steps" aria-label="Steps">
        <ol>
          {STEPS.map((name, i) => (
            <li key={name}>
              <button type="button" class={i < furthest && i !== step ? 'done' : ''} aria-current={i === step ? 'step' : undefined} disabled={i > furthest || busy} onClick={() => go(i)}>
                <span class="number">{i + 1}</span>
                <span class="name">{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <main ref={page} class="page">
        <div class="column" key={step}>
          {step === 0 && (
            <WebsiteStep {...{ address, setAddress, limit, setLimit, reading, error }} start={start} stop={() => stop.current?.abort()} edited={!!facts && furthest > 1} />
          )}
          {step === 1 && health && site && <HealthStep health={health} site={site} platform={platform} setPlatform={setPlatformId} />}
          {step === 2 && facts && site && <FactsStep facts={facts} setFacts={setFacts} site={site} />}
          {step === 3 && output && site && health && <FilesStep {...{ output, site, health, platform, options, setOptions }} />}
          {step === 4 && output && site && health && (
            <InstallStep {...{ output, site, health, platform, recheck, reading, error, checkAgain }} setPlatform={setPlatformId} stop={() => stop.current?.abort()} />
          )}
        </div>
      </main>

      {step > 0 && (
        <footer class="bar">
          <button type="button" disabled={busy} onClick={() => go(step - 1)}>Back</button>
          {step < 4 && (
            <button type="button" class="primary" onClick={() => go(step + 1)}>
              Next: {STEPS[step + 1].toLowerCase()}
            </button>
          )}
        </footer>
      )}
    </div>
  );
}
