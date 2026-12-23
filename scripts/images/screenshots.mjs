// Takes the README pictures from the demo. Usage: npm run demo (in another terminal), then:
//   node scripts/screenshots.mjs [folder] [light|dark] [width] [height] [scale]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [out = 'docs/images', theme = 'light', width = 1040, height = 720, scale = 2] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: +scale, colorScheme: theme });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: `${out}/${name}${theme === 'dark' ? '-dark' : ''}.png` });
const next = () => page.locator('.bar .primary').click();

await page.goto('http://localhost:1420/');
await page.getByLabel('Your website').fill('oliveandfig.example');
await shot('1-website');
await page.keyboard.press('Enter');
await page.getByText('3 to improve').waitFor();
await shot('2-health');
await next();
await page.getByRole('heading', { name: 'Check your facts' }).waitFor();
await shot('3-facts');
await next();
await page.getByRole('checkbox', { name: /PerplexityBot/ }).check();
await page.getByRole('checkbox', { name: /GPTBot/ }).check();
await page.locator('.files').evaluate((e) => e.scrollIntoView({ block: 'center' }));
await shot('4-files');
const download = page.waitForEvent('download');
await page.getByRole('button', { name: 'Download zip' }).click();
await download;
await next();
await shot('5-install');
await page.getByRole('button', { name: 'Check again' }).click();
await page.locator('.again table').waitFor();
await page.locator('.again').evaluate((e) => e.scrollIntoView({ block: 'end' }));
await shot('6-check-again');
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
