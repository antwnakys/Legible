// Draws the README's hero, before/after and social images from the HTML files next to this one.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const [name, height, scale] of [['hero', 600, 2], ['before-after', 570, 2], ['social-preview', 640, 1]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height }, deviceScaleFactor: scale });
  await page.goto(new URL(`${name}.html`, import.meta.url).href);
  await page.screenshot({ path: `docs/images/${name}.png`, omitBackground: true });
  await page.close();
}
await browser.close();
