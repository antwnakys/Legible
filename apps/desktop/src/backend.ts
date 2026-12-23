import type { AiRequest, Fetcher, ProviderId } from '@legible/core';
import { invoke } from '@tauri-apps/api/core';

/** Everything the window needs from the computer. */
export interface Backend {
  fetch: Fetcher;
  saveZip(name: string, data: Uint8Array): Promise<boolean>;
  openLink(url: string): Promise<void>;
  /** true = in the keychain; false = this computer has none, so only until the app closes. */
  keySave(provider: ProviderId, key: string): Promise<boolean>;
  keyExists(provider: ProviderId): Promise<boolean>;
  keyDelete(provider: ProviderId): Promise<void>;
  /** The provider's own answer to "which models can this key use?" */
  aiModels(provider: ProviderId): Promise<unknown>;
  askAi(request: AiRequest): Promise<unknown>;
  delayMs?: number;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const desktop: Backend = {
  async fetch(url, signal) {
    const page = invoke<{ url: string; status: number; headers: Record<string, string>; body: string }>('fetch_page', { url });
    // Stop reacts at once, even if a slow page is still on its way.
    const stopped = new Promise<never>((_, reject) => {
      if (signal?.aborted) reject(new Error('stopped'));
      signal?.addEventListener('abort', () => reject(new Error('stopped')), { once: true });
    });
    const r = await Promise.race([page, stopped]);
    return { ...r, body: Uint8Array.from(atob(r.body), (c) => c.charCodeAt(0)) };
  },
  saveZip: (name, data) => invoke('save_zip', { name, data: toBase64(data) }),
  openLink: (url) => invoke('open_link', { url }),
  keySave: (provider, key) => invoke('key_save', { provider, key }),
  keyExists: (provider) => invoke('key_exists', { provider }),
  keyDelete: (provider) => invoke('key_delete', { provider }),
  aiModels: (provider) => invoke('ai_models', { provider }),
  askAi: ({ provider, model, body }) => invoke('ask_ai', { provider, model, body }),
};

export let backend: Backend = desktop;
/** Only used by "npm run demo", before anything is shown. */
export const useBackend = (b: Backend) => {
  backend = b;
};

export const message = (e: unknown): string =>
  typeof e === 'string' ? e : e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
