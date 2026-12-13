const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');

const pageUrl = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
let browser;
before(async () => {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.SHIYIN_CHROMIUM || undefined,
  });
});
after(async () => {
  await browser?.close();
});

async function fresh(t, url = pageUrl) {
  const ctx = await browser.newContext({
    offline: true,
    acceptDownloads: true,
    locale: 'zh-CN',
    viewport: { width: 1360, height: 810 },
  });
  const errors = [],
    requests = [];
  await ctx.route(/^https?:/, (req) => {
    requests.push(req.request().url());
    return req.abort();
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  t.after(async () => {
    await ctx.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  });
  await p.goto(url);
  await p.waitForSelector('#heading');
  return p;
}

async function importText(p, content) {
  await p.click('#importHero');
  await p.fill('#pasteList', content);
  await p.click('#previewText');
  await p.click('#addList');
}

async function chooseList(p, name, csv) {
  await p.click('#importHero');
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('#chooseSongs')]);
  await chooser.setFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(csv) });
}

async function download(p, id) {
  const [file] = await Promise.all([p.waitForEvent('download'), p.click(id)]);
  // Chromium assigns an opaque temporary name. Restore the extension before opening the file.
  const destination = (await file.path()) + path.extname(file.suggestedFilename());
  await file.saveAs(destination);
  return destination;
}

async function bind(p, selector, share, caption = '') {
  await p.locator(selector).first().click();
  await p.fill('#bindingURL', share);
  await p.fill('#bindingNote', caption);
  await p.click('#saveBinding');
}

test('public page starts empty and the optional demo works on narrow screens', async (t) => {
  const p = await fresh(t);
  assert.equal(await p.locator('.track').count(), 0);
  assert.equal(await p.locator('#snapshot').textContent(), '{}');
  await p.getByRole('button', { name: '试用示例歌单' }).click();
  await p.click('#addList');
  assert.equal(await p.locator('.track').count(), 8);
  await bind(p, '.bind', 'https://example.org/recording', '演奏版');
  for (const width of [320, 375, 390, 590, 768, 960, 1024, 1190, 1440]) {
    await p.setViewportSize({ width, height: 810 });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await p.locator('.track .fast').first().isVisible(), true);
  }
});

test('search terms retain versions and links stay with the selected artist', async (t) => {
  const p = await fresh(t);
  await importText(p, '海风 - 甲\n海风 - 乙\n海风（Live） - 乙\n海风 - 甲');
  assert.equal(await p.locator('.track').count(), 3);
  const live = p.locator('.track').filter({ hasText: 'Live' });
  const bili = new URL(await live.locator('[data-engine="bili"]').getAttribute('href'));
  assert.equal(bili.hostname, 'search.bilibili.com');
  assert.equal(bili.searchParams.get('keyword'), '海风 Live 乙');
  await live.locator('.songTitle').click();
  const query = 'A+B / 现场 & 经典 #1';
  await p.fill('#terms', query);
  const yt = new URL(await p.locator('.destinations [data-engine="yt"]').getAttribute('href'));
  assert.equal(yt.searchParams.get('search_query'), query);
  await p.click('#dlgClose');
  await bind(
    p,
    '.track:has-text("Live") .bind',
    '【现场】 https://example.org/live?t=32&track=1 分享',
    '最喜欢的一场'
  );
  await p.reload();
  await p.click('#sortBtn');
  await p.click('[data-sort="artist"]');
  assert.equal(await p.locator('.saved').count(), 1);
  assert.equal(
    await live.locator('.saved').getAttribute('href'),
    'https://example.org/live?t=32&track=1'
  );
  await p.click('.editVersion');
  await p.click('#unbind');
  assert.equal(await p.locator('.saved').count(), 0);
  assert.equal(await p.locator('.track').count(), 3);
});

test('source CSV supports quoted fields, repeated imports and non-destructive conflicts', async (t) => {
  const p = await fresh(t);
  const content =
    '\uFEFF歌名,歌手,专辑,来源,链接\r\n"Light, ""Again""",甲,专辑,QQ音乐,https://example.org/v1\r\n"Light, ""Again""",甲,专辑,网易云音乐,https://example.org/v1';
  await chooseList(p, 'music.csv', content);
  await p.click('#addList');
  assert.equal(await p.locator('.track').count(), 1);
  assert.equal(await p.locator('.entry').textContent(), 'Light, "Again"');
  assert.equal(await p.locator('.sourcePill').count(), 2);
  await chooseList(p, 'music.csv', content);
  await p.waitForSelector('#planned');
  assert.equal(await p.locator('#addList').count(), 0);
  await p.click('#dlgClose');
  await chooseList(p, 'music.csv', content.replaceAll('/v1', '/v2'));
  await p.click('#addList');
  assert.equal(await p.locator('.saved').getAttribute('href'), 'https://example.org/v1');
  await chooseList(p, 'music.csv', content.replaceAll('/v1', '/v2'));
  await p.locator('#dlgBody select').selectOption('replace');
  await p.click('#addList');
  assert.equal(await p.locator('.saved').getAttribute('href'), 'https://example.org/v2');
});

test('malformed files and unsafe schemes do not change a library', async (t) => {
  const p = await fresh(t);
  await importText(p, '缓慢 - 甲');
  await p.click('.bind');
  for (const invalid of [
    'javascript:alert(1)',
    'file:///local-file',
    'https://a.test https://b.test',
    'https://u:p@a.test',
  ]) {
    await p.fill('#bindingURL', invalid);
    await p.click('#saveBinding');
    assert(await p.isVisible('.err'));
  }
  await p.click('#dlgClose');
  await chooseList(p, 'bad.csv', '歌名,链接\n歌一,https://example.com/\n歌二,javascript:alert(1)');
  await p.waitForSelector('#toast:not([hidden])');
  assert.equal(await p.locator('#addList').count(), 0);
  assert.equal(await p.locator('.track').count(), 1);
});

test('portable HTML and JSON restore in a clean browser, including literal markup in titles', async (t) => {
  const p = await fresh(t);
  const title = 'Test </script><b> title';
  await importText(p, title + ' - 示例');
  await bind(p, '.bind', 'https://example.net/live', '第一版');
  await p.click('#sync');
  const snapshot = await download(p, '#portableCopy'),
    backup = await download(p, '#exportJSON');
  const q = await fresh(t, pathToFileURL(snapshot).href);
  assert.equal(await q.locator('.entry').textContent(), title);
  assert.equal(await q.locator('.saved').getAttribute('href'), 'https://example.net/live');
  const r = await fresh(t);
  async function restore() {
    await r.click('#sync');
    await r.locator('#backupInput').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: readFileSync(backup),
    });
    await r.click('#applyImport');
  }
  await restore();
  await restore();
  await r.reload();
  assert.equal(await r.locator('.track').count(), 1);
  assert.equal(await r.locator('.versionTag').textContent(), '第一版');
});

test('removing demo data preserves a version chosen by the user', async (t) => {
  const p = await fresh(t);
  await p.getByRole('button', { name: '试用示例歌单' }).click();
  await p.click('#addList');
  await bind(p, '.bind', 'https://example.org/piano', '留在歌单里');
  await p.click('#origins [data-source="示例歌单"]');
  await p.click('#clearDemo');
  await p.reload();
  assert.equal(await p.locator('.track').count(), 1);
  assert.equal(await p.textContent('.versionTag'), '留在歌单里');
  assert.equal(await p.locator('[data-source="示例歌单"]').count(), 0);
});
test('one search can be followed by paste, explicit save and a visit to the exact URL', async (t) => {
  const p = await fresh(t);
  await importText(p, '海边的风（Live） - 声音小组');
  // Simulate the external page click without ever leaving the isolated browser.
  await p.evaluate(() => {
    window.openedUrls = [];
    document.addEventListener(
      'click',
      (e) => {
        const a = e.target.closest('a[target="_blank"]');
        if (a) {
          e.preventDefault();
          window.openedUrls.push(a.href);
        }
      },
      true
    );
  });
  await p.click('.quick[data-engine="bili"]');
  await p.waitForSelector('#dock:not([hidden])');
  await p.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', '来自演出页 https://example.org/live?p=3&t=89 分享');
    document.body.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
    );
  });
  assert.equal(await p.inputValue('#bindingURL'), 'https://example.org/live?p=3&t=89');
  assert.equal(await p.locator('.saved').count(), 0);
  await p.click('#saveBinding');
  await p.click('.saved');
  const links = await p.evaluate(() => window.openedUrls);
  assert.equal(new URL(links[0]).searchParams.get('keyword'), '海边的风 Live 声音小组');
  assert.equal(links[1], 'https://example.org/live?p=3&t=89');
  await p.click('#views [data-view="recent"]');
  assert.equal(await p.locator('.track').count(), 1);
});
