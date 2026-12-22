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
    // Use real key presses. Targeting a button each time would mask lost focus.
    const activeControl = () =>
      page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.id);
    const skillOrder = () => page.locator('#tags span').allTextContents();
    await page.fill('#tag', 'Go');
    await page.keyboard.press('Enter');
    assert.equal(await activeControl(), 'Move up Go', 'Focus should follow the fourth skill');
    await page.keyboard.press('Enter');
    assert.equal(await activeControl(), 'Move up Go');
    await page.keyboard.press('Enter');
    assert.deepEqual(await skillOrder(), ['JavaScript', 'Go', 'React', 'Python']);
    await page.keyboard.press('Space');
    assert.deepEqual(await skillOrder(), ['Go', 'JavaScript', 'React', 'Python']);
    assert.match(await activeControl(), /^(Move down|Remove) Go$/);
    await page.getByRole('button', { name: 'Move down Go', exact: true }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await activeControl(), 'Move down Go');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    assert.deepEqual(await skillOrder(), ['JavaScript', 'React', 'Python', 'Go']);
    assert.match(await activeControl(), /^(Move up|Remove) Go$/);
    await page.getByRole('button', { name: 'Remove Go', exact: true }).press('Enter');
    assert.equal(await activeControl(), 'tag');
    await page.getByRole('button', { name: 'Remove Python', exact: true }).press('Enter');
    await page.keyboard.type('Python');
    await page.keyboard.press('Enter');
    assert.equal(await activeControl(), 'tag', 'Keep the input focused while there is capacity');
    assert.deepEqual(await skillOrder(), ['JavaScript', 'React', 'Python']);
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
          description: xml.querySelector('title')?.textContent,
          alt: img.alt,
          size: [img.naturalWidth, img.naturalHeight],
          error: xml.querySelector('parsererror')?.textContent,
        };
      });
    const { unified } = await import('unified');
    const { default: remarkParse } = await import('remark-parse');
    const markdown = unified().use(remarkParse);
    const checkDescription = async (expected) => {
      const card = await inspect();
      assert.equal(card.alt, expected);
      assert.equal(card.description, expected);
      const [paragraph] = markdown.parse(await page.inputValue('#snippet')).children;
      assert.equal(paragraph.children.length, 1);
      const [image] = paragraph.children;
      assert.equal(image.type, 'image');
      assert.equal(image.url, './aurora.svg');
      assert.equal(image.alt, expected);
    };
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
    const before = await inspect();
    await page.click('#templates');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#save-template')]);
    assert.equal(file.suggestedFilename(), 'aurora-template.json');
    const saved = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
    assert.deepEqual(saved, {
      version: 1,
      headline: 'A small test',
      skills: await page.locator('#tags span').allTextContents(),
      design: await page.locator('#motifs [aria-pressed="true"]').innerText(),
      palette: await page.locator('#theme').innerText(),
      motion: true,
    });
    await page.keyboard.press('Escape');
    assert.equal((await inspect()).svg, before.svg);
    const cards = page.locator('#gallery button');
    const presets = new Set();
    for (let i = 0; i < (await cards.count()); i++) {
      await page.click('#templates');
      const preview = await cards.nth(i).locator('img').getAttribute('src');
      await cards.nth(i).press('Enter');
      const result = await inspect();
      assert.equal(result.error, undefined);
      assert.equal(result.svg, decodeURIComponent(preview.slice(preview.indexOf(',') + 1)));
      assert.equal(await page.inputValue('#title'), 'R & D <design> [beta]');
      assert.equal(await page.inputValue('#handle'), '@example');
      presets.add(result.svg);
    }
    assert.ok(presets.size >= 4);
    await page.click('#templates');
    await page.setInputFiles(
      '#template-file',
      path.resolve(__dirname, '../examples/mahasiswa.json'),
    );
    await page.locator('#library').waitFor({ state: 'hidden' });
    const current = await inspect();
    assert.ok(presets.has(current.svg));
    assert.match(current.svg, /Mahasiswa Informatika/);
    await checkDescription(
      'R & D <design> [beta] · Mahasiswa Informatika · Membangun aplikasi kampus · JavaScript, Laravel, MySQL',
    );
    await page.click('#templates');
    for (const invalid of [
      '{',
      ' '.repeat(8193),
      'null',
      { version: 2 },
      { palette: 'Missing' },
      { design: 'Missing' },
      { motion: 'yes' },
      { skills: ['JS', 'js'] },
      { skills: ['one', 'two', 'three', 'four', 'five'] },
      { skills: [''] },
      { skills: [23] },
      { headline: 'a'.repeat(81) },
      { headline: '\u0000' },
    ]) {
      const text = typeof invalid === 'string' ? invalid : JSON.stringify({ ...saved, ...invalid });
      await page.setInputFiles('#template-file', {
        name: 'broken.json',
        mimeType: 'application/json',
        buffer: Buffer.from(text),
      });
      await page.locator('#template-error').filter({ hasText: 'valid Card Studio' }).waitFor();
      assert.equal((await inspect()).svg, current.svg);
      await page.click('#close-library');
      await page.click('#templates');
    }
    const [picker] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.click('#load-template'),
    ]);
    await picker.setFiles(await file.path());
    await page.locator('#library').waitFor({ state: 'hidden' });
    assert.equal((await inspect()).svg, before.svg);
    for (const width of [1280, 920, 768, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await page.click('#templates');
      assert.ok(await page.locator('#library').evaluate((el) => el.scrollWidth <= el.clientWidth));
      await page.click('#close-library');
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'overflow at ' + width,
      );
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
      assert.equal(download.suggestedFilename(), 'aurora.svg');
      assert.equal(fs.readFileSync(await download.path(), 'utf8'), (await inspect()).svg);
    }
    await page.click('#reset');
    await page.fill('#title', 'Nara [UI] \\ Lab');
    await page.fill('#role', '  Mobile\n  development  ');
    await page.getByRole('button', { name: 'Move up Python', exact: true }).click();
    await checkDescription('Nara [UI] \\ Lab · Mobile development · JavaScript, Python, React');
    await page.fill('#role', '');
    await page.getByRole('button', { name: 'Remove Python', exact: true }).click();
    await checkDescription('Nara [UI] \\ Lab · JavaScript, React');
    for (const skill of ['JavaScript', 'React']) {
      await page.getByRole('button', { name: 'Remove ' + skill, exact: true }).click();
    }
    await checkDescription('Nara [UI] \\ Lab');
    await page.click('#reset');
    assert.equal(
      await page.inputValue('#title'),
      await page.locator('#title').evaluate((el) => el.defaultValue),
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(net, []);
    console.log(
      variants.size,
      'unique valid SVGs, 6 viewport widths, motion, input, keyboard focus, reordering, templates, JSON round trip, export, reset and offline checks passed.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
