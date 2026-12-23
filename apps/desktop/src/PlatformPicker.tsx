import { PLATFORMS, type Platform, type PlatformId } from '@legible/core';

export function PlatformPicker({ platform, detected, setPlatform }: { platform: Platform; detected: Platform; setPlatform: (id: PlatformId) => void }) {
  return (
    <>
      <h2>{detected.id === 'other' ? 'We couldn’t tell what your site runs on' : `This looks like ${detected.name}`}</h2>
      <p>{platform.summary}</p>
      <label for="platform">Not right? Choose yours</label>
      <select id="platform" value={platform.id} onChange={(e) => setPlatform(e.currentTarget.value as PlatformId)}>
        {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </>
  );
}
