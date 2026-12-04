// Builds the link preview card from a fresh capture of the live Home page.
// Usage: node scripts/make-social-image.mjs
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const data = async (path, type) =>
  `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const paper = await data('apps/web/src/fonts/PaperMono-Variable.woff2', 'font/woff2');
const doto = await data('apps/web/src/fonts/Doto-Variable.woff2', 'font/woff2');
const logo = await data('apps/web/public/branding/logo-dark.svg', 'image/svg+xml');

const browser = await chromium.launch();
const site = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
});
await site.addInitScript(() => localStorage.setItem('kitolune.theme', 'dark'));
const home = await site.newPage();
await home.goto('https://kitolune.com/', { waitUntil: 'load' });
await home.waitForTimeout(3500);
const shot = `data:image/png;base64,${(await home.screenshot()).toString('base64')}`;

const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(`<!doctype html>
<style>
  @font-face { font-family: Paper; src: url(${paper}); font-weight: 100 900; }
  @font-face { font-family: Doto; src: url(${doto}); font-weight: 100 900; }
  * { margin: 0; box-sizing: border-box; }
  body {
    width: 1200px; height: 630px; overflow: hidden; position: relative; color: #e7eaf1; font-family: Paper;
    background: radial-gradient(70% 90% at 88% 30%, rgb(124 106 239 / 34%), transparent 70%), #090b10;
  }
  .logo { position: absolute; left: 60px; top: 48px; width: 196px; }
  .count { position: absolute; left: 58px; top: 132px; font: 700 76px/1 Doto; color: #9aabdb; }
  h1 { position: absolute; left: 60px; top: 228px; font-size: 50px; font-weight: 500; line-height: 1.16; letter-spacing: -0.03em; }
  p { position: absolute; left: 60px; top: 362px; width: 500px; font-size: 22px; line-height: 1.4; color: #b7c0d0; }
  ul { position: absolute; left: 60px; top: 446px; width: 520px; display: flex; flex-wrap: wrap; gap: 10px; padding: 0; list-style: none; }
  li { padding: 7px 14px; border-radius: 999px; font-size: 16px; background: #1b1e25; box-shadow: 0 0 0 1px #343946; }
  img.shot {
    position: absolute; left: 610px; top: 62px; width: 1000px; border-radius: 16px;
    box-shadow: 0 0 0 1px #343946, 0 30px 90px rgb(0 0 0 / 60%), 0 0 100px rgb(124 106 239 / 26%);
  }
</style>
<img class="shot" src="${shot}">
<img class="logo" src="${logo}">
<div class="count">460+ tools.</div>
<h1>Private by design.<br>Ready offline.</h1>
<p>PDF, image, text and file tools that run on your device.</p>
<ul><li>Runs on your device</li><li>No account</li><li>Works offline after setup</li></ul>`);
await card.evaluate(() => document.fonts.ready);
await card.waitForTimeout(500);
await card.screenshot({ path: 'apps/web/public/social.png' });
await browser.close();
