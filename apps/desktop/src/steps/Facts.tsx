import { applyAiAnswer, buildAiRequest, PROVIDERS, readModels, ROW_FIELDS, TEXT_FIELDS, type Facts, type Field, type ProviderId, type Row, type RowKey, type Site, type TextKey } from '@legible/core';
import { useEffect, useState } from 'preact/hooks';
import { backend } from '../backend';
import { Problem, Title, WebLink } from '../ui';

function Source({ item, id }: { item: Field | Row; id?: string }) {
  if (item.origin === 'you') return <p class="source" id={id}>Written by you</p>;
  if (!item.source) return <p class="source empty" id={id}>Not found. Add it, or leave it empty.</p>;
  const path = decodeURI(new URL(item.source).pathname);
  return (
    <p class="source" id={id}>
      {item.origin === 'ai' ? 'Found by AI on ' : 'Found on '}
      <WebLink url={item.source}>{path === '/' ? 'your home page' : path}</WebLink>
    </p>
  );
}

const lines = (text: string, width: number) => text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / width)), 0);

const SECTIONS: { title: string; text: TextKey[]; rows: RowKey[] }[] = [
  { title: 'The basics', text: ['name', 'description', 'audience'], rows: [] },
  { title: 'What you offer', text: [], rows: ['services'] },
  { title: 'Prices and booking', text: ['pricing', 'booking'], rows: [] },
  { title: 'Where and when', text: ['location', 'area', 'hours'], rows: [] },
  { title: 'Contact', text: ['email', 'phone'], rows: ['social'] },
  { title: 'Questions and pages', text: [], rows: ['faq', 'keyPages'] },
];

export function FactsStep({ facts, setFacts, site }: { facts: Facts; setFacts: (f: Facts) => void; site: Site }) {
  const setText = (key: TextKey, value: string) => setFacts({ ...facts, [key]: value ? { value, origin: 'you' } : { value: '' } });
  const setRows = (key: RowKey, rows: Row[]) => setFacts({ ...facts, [key]: rows });

  return (
    <>
      <Title lead="We filled this in with your site’s own words. Check it, correct it, and add what’s missing. Empty fields are left out of your files.">Check your facts</Title>
      <FillWithAi facts={facts} setFacts={setFacts} site={site} />
      {SECTIONS.map((s) => (
        <section class="facts" key={s.title}>
          <h2>{s.title}</h2>
          {s.text.map((key) => {
            const spec: { key: string; label: string; hint: string; lines?: number } = TEXT_FIELDS.find((f) => f.key === key)!;
            const field = facts[key];
            const common = { id: key, value: field.value, 'aria-describedby': `${key}-source${spec.hint ? ` ${key}-hint` : ''}` };
            return (
              <div class="field" key={key}>
                <label for={key}>{spec.label}</label>
                {spec.hint && <p class="hint" id={`${key}-hint`}>{spec.hint}</p>}
                {spec.lines ? (
                  <textarea {...common} rows={Math.min(14, Math.max(spec.lines, lines(field.value, 80)))} onInput={(e) => setText(key, e.currentTarget.value)} />
                ) : (
                  <input type="text" {...common} onInput={(e) => setText(key, e.currentTarget.value)} />
                )}
                <Source item={field} id={`${key}-source`} />
              </div>
            );
          })}
          {s.rows.map((key) => <Rows key={key} name={key} rows={facts[key]} setRows={(r) => setRows(key, r)} />)}
        </section>
      ))}
    </>
  );
}

function Rows({ name, rows, setRows }: { name: RowKey; rows: Row[]; setRows: (r: Row[]) => void }) {
  const spec = ROW_FIELDS.find((f) => f.key === name)!;
  const [focusLast, setFocusLast] = useState(false);
  const edit = (i: number, change: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { title: r.title, detail: r.detail, origin: 'you' as const, ...change } : r)));
  return (
    <fieldset class="rows">
      <legend>{spec.label}</legend>
      {!rows.length && <p class="source empty">Not found. Add {name === 'services' ? 'them' : 'some'}, or leave this empty.</p>}
      <ul>
        {rows.map((r, i) => (
          <li key={i} class={name === 'faq' ? 'stacked' : ''}>
            <input
              type="text"
              aria-label={`${spec.titleLabel} ${i + 1}`}
              placeholder={spec.titleLabel}
              value={r.title}
              ref={(el) => {
                if (el && focusLast && i === rows.length - 1) {
                  el.focus();
                  setFocusLast(false);
                }
              }}
              onInput={(e) => edit(i, { title: e.currentTarget.value })}
            />
            <textarea
              aria-label={`${spec.detailLabel} ${i + 1}`}
              placeholder={spec.detailLabel}
              rows={Math.min(6, lines(r.detail, name === 'faq' ? 80 : 44))}
              value={r.detail}
              onInput={(e) => edit(i, { detail: e.currentTarget.value })}
            />
            <button type="button" class="small" aria-label={`Remove ${r.title || `row ${i + 1}`}`} onClick={() => setRows(rows.filter((_, n) => n !== i))}>Remove</button>
            {name !== 'keyPages' && <Source item={r.source || r.origin ? r : { ...r, origin: 'you' }} />}
          </li>
        ))}
      </ul>
      <button
        type="button"
        class="small"
        onClick={() => {
          setRows([...rows, { title: '', detail: '', origin: 'you' }]);
          setFocusLast(true);
        }}
      >
        {spec.add}
      </button>
    </fieldset>
  );
}

function FillWithAi({ facts, setFacts, site }: { facts: Facts; setFacts: (f: Facts) => void; site: Site }) {
  const [id, setId] = useState<ProviderId>('openai');
  const provider = PROVIDERS.find((p) => p.id === id)!;
  const [model, setModel] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [hasKey, setHasKey] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let current = true;
    setModel('');
    setModels([]);
    setHasKey(false);
    setKey('');
    void backend.keyExists(id).then((yes) => current && setHasKey(yes)).catch(() => {});
    return () => {
      current = false;
    };
  }, [id]);

  useEffect(() => {
    if (!hasKey) return;
    let current = true;
    backend
      .aiModels(id)
      .then((answer) => {
        if (!current) return;
        const { names, suggested } = readModels(id, answer);
        setModels(names);
        setModel((m) => m || suggested);
      })
      .catch((e) => current && setError(e));
    return () => {
      current = false;
    };
  }, [id, hasKey]);

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNote('');
    try {
      await work();
    } catch (e) {
      setError(e);
    }
    setBusy(false);
  };
  const saveKey = () =>
    attempt(async () => {
      const kept = await backend.keySave(id, key);
      setKey('');
      setHasKey(true);
      setNote(kept ? 'Key saved in your computer’s keychain.' : 'We couldn’t use your computer’s keychain, so the key is kept only until you close Legible.');
    });
  const forget = () =>
    attempt(async () => {
      await backend.keyDelete(id);
      setHasKey(false);
      setNote('Key deleted.');
    });
  const fill = () =>
    attempt(async () => {
      const result = applyAiAnswer(facts, site, id, await backend.askAi(buildAiRequest(site, id, model.trim())));
      setFacts(result.facts);
      const added = result.added ? `Added ${result.added} ${result.added === 1 ? 'fact' : 'facts'}. Please check ${result.added === 1 ? 'it' : 'them'} below.` : 'Nothing new was found on your site.';
      setNote(result.dropped ? `${added} We left out ${result.dropped} that your site doesn’t clearly say.` : added);
    });
  const request = buildAiRequest(site, id, model);

  return (
    <details class="card ai">
      <summary>Fill the gaps with AI (optional)</summary>
      <p>
        This uses your own account with an AI provider, and they may charge you for it. It sends the text of {request.pagesSent === request.pagesTotal ? '' : `the ${request.pagesSent} most useful of your `}
        {request.pagesTotal} public {request.pagesTotal === 1 ? 'page' : 'pages'} to {provider.name}, and nothing else. It only fills empty fields, and drops any answer it can’t back up with a quote from your site.
      </p>
      <div class="ai-grid">
        <div class="field">
          <label for="provider">AI provider</label>
          <select id="provider" value={id} disabled={busy} onChange={(e) => setId(e.currentTarget.value as ProviderId)}>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {hasKey && (
          <div class="field">
            <label for="model">Model</label>
            <input id="model" type="text" list="models" spellcheck={false} value={model} disabled={busy} placeholder="Type a model name" onInput={(e) => setModel(e.currentTarget.value)} />
            <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
            <p class="hint">We suggest the newest that suits this. Bigger models cost more.</p>
          </div>
        )}
      </div>
      {hasKey ? (
        <div class="buttons">
          <button type="button" class="primary" disabled={busy || !model.trim()} onClick={fill}>{busy ? 'Working…' : 'Fill empty fields'}</button>
          <button type="button" disabled={busy} onClick={forget}>Delete my key</button>
        </div>
      ) : (
        <form class="field" onSubmit={(e) => { e.preventDefault(); void saveKey(); }}>
          <label for="key">Your API key</label>
          <div class="address-row">
            <input id="key" type="password" autocomplete="off" value={key} disabled={busy} onInput={(e) => setKey(e.currentTarget.value)} />
            <button type="submit" disabled={busy || !key.trim()}>Save key</button>
          </div>
          <p class="hint">Stored only in your computer’s keychain. <WebLink url={provider.keyUrl}>Get a key</WebLink></p>
        </form>
      )}
      <p aria-live="polite" class="note">{busy ? 'This can take a minute or two.' : note}</p>
      <Problem error={error} />
    </details>
  );
}
