const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 880 },
      acceptDownloads: true,
    });
    const errors = [],
      net = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) net.push(r.url());
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../studio.html')).href);
    const design = page.locator('#motifs button'),
      palette = page.locator('#swatches button');
    assert.ok((await design.count()) >= 5);
    assert.ok((await palette.count()) >= 6);
    const inspect = async () =>
      page.evaluate(async () => {
        const img = document.querySelector('#preview');
        await img.decode();
        const svg = decodeURIComponent(img.src.split(',').slice(1).join(','));
        const xml = new DOMParser().parseFromString(svg, 'image/svg+xml');
        return {
          svg,
          size: [img.naturalWidth, img.naturalHeight],
          error: xml.querySelector('parsererror')?.textContent,
        };
      });
    const variants = new Set();
    for (let i = 0; i < (await design.count()); i++) {
      await design.nth(i).click();
      for (let j = 0; j < (await palette.count()); j++) {
        await palette.nth(j).click();
        let v = await inspect();
        assert.equal(v.error, undefined);
        assert.deepEqual(v.size, [860, 300]);
        variants.add(v.svg);
      }
    }
    assert.equal(variants.size, (await palette.count()) * (await design.count()));
    await page.fill('#title', 'R & D <design> [beta]');
    await page.fill('#handle', '@example');
    await page.fill('#role', 'A small test');
    await page.check('#motion');
    const updated = await inspect();
    assert.ok(updated.svg.includes('R &amp; D &lt;design&gt; [beta]'));
    assert.ok(updated.svg.includes('@keyframes drift'));
    assert.ok(updated.svg.includes('>@example<'));
    await page.fill('#tag', 'Go');
    await page.click('#add');
    assert.equal(await page.locator('#tags li').count(), 4);
    await page.getByRole('button', { name: 'Move up Go', exact: true }).click();
    let items = await page.locator('#tags span').allTextContents();
    assert.equal(items[2], 'Go');
    const firstSkill = items[0];
    await page.locator('#tags li').first().dragTo(page.locator('#tags li').nth(2));
    items = await page.locator('#tags span').allTextContents();
    assert.equal(items[2], firstSkill);
    await page.getByRole('button', { name: 'Remove Go', exact: true }).click();
    assert.equal(await page.locator('#tags li').count(), 3);
    await page.click('#copy');
    assert.ok((await page.inputValue('#snippet')).endsWith('(./aurora.svg)'));
    for (const width of [1280, 920, 768, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 850 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'overflow at ' + width,
      );
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
      assert.equal(download.suggestedFilename(), 'aurora.svg');
      assert.equal(fs.readFileSync(await download.path(), 'utf8'), (await inspect()).svg);
    }
    await page.click('#reset');
    assert.equal(
      await page.inputValue('#title'),
      await page.locator('#title').evaluate((el) => el.defaultValue),
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(net, []);
    console.log(
      variants.size,
      'unique valid SVGs, 6 viewport widths, motion, user input, skill reordering, export, reset, local-only checks passed.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
