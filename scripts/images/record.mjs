// Records docs/images/demo.gif by using the demo like a person would. Needs ffmpeg.
//   npm run demo   (in another terminal), then:   node scripts/images/record.mjs
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const dir = mkdtempSync(join(tmpdir(), 'legible-gif-'));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 640 }, colorScheme: 'light' });
await page.goto('http://localhost:1420/?delay=260');
await page.addStyleTag({ content: '#cursor{position:fixed;z-index:9;width:26px;left:0;top:0;pointer-events:none;filter:drop-shadow(0 1px 2px #0006)} *{caret-color:transparent!important;transition:none!important}' });
await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<svg id="cursor" viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9 3.8 7.2-3 1.5-3.7-7.3L4 20.5z" fill="#111" stroke="#fff" stroke-width="1.4"/></svg>'));

const frames = [];
const snap = async (seconds) => {
  const file = join(dir, `${frames.length}.png`);
  await page.screenshot({ path: file });
  frames.push(`file '${file}'\nduration ${seconds}`);
};
let at = [760, 520];
const place = ([x, y]) => page.evaluate(([x, y]) => (document.getElementById('cursor').style.transform = `translate(${x}px,${y}px)`), [x, y]);
const moveTo = async (locator, dx = 0.5) => {
  const b = await locator.boundingBox();
  const to = [b.x + b.width * dx, b.y + b.height * 0.55];
  for (const t of [0.35, 0.7, 0.92, 1]) {
    await place([at[0] + (to[0] - at[0]) * t, at[1] + (to[1] - at[1]) * t]);
    await snap(0.05);
  }
  at = to;
};
const click = async (locator, dx) => {
  await moveTo(locator, dx);
  await snap(0.25);
  await locator.click();
};
const scroll = async (distance, steps = 7) => {
  for (let i = 1; i <= steps; i++) {
    await page.locator('.page').evaluate((e, d) => e.scrollBy(0, d), distance / steps);
    await snap(0.05);
  }
};
const next = () => click(page.locator('.bar .primary'));

await place(at);
await snap(1);
const address = page.getByLabel('Your website');
await click(address, 0.3);
for (const part of ['ol', 'olive', 'oliveand', 'oliveandfig', 'oliveandfig.ex', 'oliveandfig.example']) {
  await address.fill(part);
  await snap(0.11);
}
await click(page.getByRole('button', { name: 'Read my site' }));
const done = page.getByText('3 to improve');
while (!(await done.isVisible())) await snap(0.035);
await snap(1.6);
await click(page.getByText('See each crawler'), 0.4);
await snap(1.7);
await next();
await snap(1.2);
await scroll(330);
await snap(1.6);
await scroll(330);
await snap(1.5);
await next();
await snap(0.6);
await click(page.getByRole('checkbox', { name: /PerplexityBot/ }));
await snap(0.3);
await click(page.getByRole('checkbox', { name: /GPTBot/ }));
await snap(0.4);
await scroll(330);
await snap(2.4);
const download = page.waitForEvent('download');
await click(page.getByRole('button', { name: 'Download zip' }));
await download;
await snap(0.8);
await next();
await snap(1.6);
const again = page.getByRole('button', { name: 'Check again' });
await page.locator('.page').evaluate((e) => (e.scrollTop = e.scrollHeight));
await snap(0.5);
await click(again);
while (!(await page.locator('.again table').isVisible())) await snap(0.035);
await page.locator('.page').evaluate((e) => (e.scrollTop = e.scrollHeight));
await snap(3);
await browser.close();

const list = join(dir, 'list.txt');
writeFileSync(list, frames.join('\n') + `\n${frames.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'drawbox=color=0xd5dae3:t=1,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-fps_mode', 'vfr', process.argv[2] ?? 'docs/images/demo.gif']);
rmSync(dir, { recursive: true });
