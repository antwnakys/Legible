import type { Status } from '@legible/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { backend, message } from './backend';

const ICONS: Record<Status, [string, string]> = {
  good: ['M5 10.5l3.2 3.2L15 7', 'Good'],
  warn: ['M10 5v6M10 14.2v.1', 'To improve'],
  bad: ['M6.5 6.5l7 7M13.5 6.5l-7 7', 'Problem'],
  info: ['M10 9.5V15M10 5.8v.1', 'Good to know'],
};

/** Status is always a shape and a word, never colour alone. */
export function StatusBadge({ status }: { status: Status }) {
  const [path, word] = ICONS[status];
  return (
    <span class={`badge ${status}`}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <circle cx="10" cy="10" r="10" />
        <path d={path} />
      </svg>
      {word}
    </span>
  );
}

/** A screen title that takes focus, so keyboard and screen-reader users start at the top. */
export function Title({ children, lead }: { children: ComponentChildren; lead?: ComponentChildren }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <header class="title">
      <h1 ref={ref} tabIndex={-1}>{children}</h1>
      {lead && <p class="lead">{lead}</p>}
    </header>
  );
}

export function WebLink({ url, children }: { url: string; children: ComponentChildren }) {
  return (
    <a
      href={url}
      onClick={(e) => {
        e.preventDefault();
        void backend.openLink(url).catch(() => {});
      }}
    >
      {children}
    </a>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'' | 'done' | 'failed'>('');
  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setState(''), 2500);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('failed');
    }
  };
  return (
    <button type="button" class="small" onClick={copy}>
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Couldn’t copy: select the text instead' : label}</span>
    </button>
  );
}

export function Problem({ error }: { error: unknown }) {
  return error ? <p class="problem" role="alert">{message(error)}</p> : null;
}
