import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cafe } from '../../core/test/helpers';
import { run } from '../src/run';

let dir: string;
let out: string[];
const io = () => ({ fetch: cafe().fetch, delayMs: 0, out: (s: string) => out.push(s), err: () => {} });
beforeEach(async () => {
  out = [];
  dir = await mkdtemp(join(tmpdir(), 'legible-'));
});
afterEach(() => rm(dir, { recursive: true }));

it('writes the files, and uses edited facts the second time', async () => {
  expect(await run(['oliveandfig.example', '--out', dir, '--full'], io())).toBe(0);
  expect((await readdir(dir)).sort()).toEqual(['READ-ME-FIRST.txt', 'facts.json', 'upload-to-your-site']);
  const facts = JSON.parse(await readFile(join(dir, 'facts.json'), 'utf8'));
  facts.name.value = 'New Name';
  await writeFile(join(dir, 'facts.json'), JSON.stringify(facts));
  expect(await run(['oliveandfig.example', '--out', dir, '--facts', join(dir, 'facts.json')], io())).toBe(0);
  expect(await readFile(join(dir, 'upload-to-your-site/llms.txt'), 'utf8')).toMatch(/^# New Name/);
  expect(JSON.parse(await readFile(join(dir, 'facts.json'), 'utf8')).name.value).toBe('New Name');
});
it('--check writes nothing, and --json prints clean JSON', async () => {
  expect(await run(['oliveandfig.example', '--check', '--json', '--out', dir], io())).toBe(0);
  expect(JSON.parse(out.join('\n')).summary).toBe('2 good, 3 to improve, 1 problem');
  expect(await readdir(dir)).toEqual([]);
});
it('keeps blocks unless told otherwise', async () => {
  await run(['oliveandfig.example', '--out', dir], io());
  expect(out.join('\n')).toContain('Still blocked, as your robots.txt asks: PerplexityBot, GPTBot');
});
it.each([[['--nope']], [['a.com', '--pages', 'x']], [['a.com', '--unblock', 'Foo']], [['a.com', '--platform', 'x']], [[]]])('refuses %j', async (args) => {
  expect(await run(args, io())).toBe(2);
});
it('reports a bad address without a stack trace', async () => expect(await run(['not a site'], io())).toBe(1));
