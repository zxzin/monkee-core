const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { chromium } = require('playwright');

const studio = pathToFileURL(resolve(__dirname, '../index.html')).href;

async function checkView(page, name) {
  const issues = await page.evaluate(() => {
    const problems = [];
    const root = document.documentElement;
    if (root.lang !== 'en') problems.push(root.lang);
    if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight + 1) problems.push('page overflow');
    const copy = [
      document.title,
      ...Array.from(document.querySelectorAll('.studio, #code'), (el) => el.textContent),
    ];
    for (const el of document.querySelectorAll('[aria-label], [title]')) {
      copy.push(el.getAttribute('aria-label'), el.getAttribute('title'));
    }
    problems.push(...(copy.join(' ').match(/\p{Script=Han}+/gu) || []));
    for (const el of document.querySelectorAll('button, .try, #gear, #tips, #tip, #dock, #code[open]')) {
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      if (
        b.left < -1 ||
        b.right > innerWidth + 1 ||
        b.top < -1 ||
        b.bottom > innerHeight + 1 ||
        el.scrollWidth > el.clientWidth + 1 ||
        el.scrollHeight > el.clientHeight + 1
      )
        problems.push(el.id || el.innerText);
    }
    return problems;
  });
  assert.deepEqual(issues, [], name + ' at ' + page.viewportSize().width + 'px');
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.on('pageerror', (error) => errors.push(error.message));
    page.setDefaultTimeout(4000);
    const click = (selector) => page.locator(selector).click();
    const director = () =>
      page.locator('#star').evaluate((el) => el.mustache && el.megaphone && el.state === 'speaking');
    for (const query of ['', '#director', '?lang=en', '?lang=en#director']) {
      // Each link starts a fresh visit, including links that differ only in their fragment.
      await page.goto('about:blank');
      await page.goto(studio + query);
      assert.equal(await page.locator('html').getAttribute('lang'), query.startsWith('?') ? 'en' : 'zh-CN');
      assert.equal(await director(), query.endsWith('#director'), query);
    }
    assert.equal(await page.title(), 'Monkee · Character Studio');
    await click('#embed');
    assert.match(await page.locator('#snippet').textContent(), /state="speaking" mustache megaphone/);
    await click('#close');
    await click('#direct');
    assert.equal(await director(), false);
    await click('[data-act="tug"]');
    assert.match(await page.locator('#tip').textContent(), /Drag/);
    await click('#auto');
    assert.equal(await page.locator('#auto').getAttribute('aria-label'), 'Pause autoplay');
    await click('#auto');
    await click('nav [data-mode=uses]');
    for (const option of await page.locator('#dock button').all()) {
      await option.click();
      await checkView(page, await option.textContent());
    }
    await click('#say');
    assert.equal(await page.locator('#say').textContent(), 'Stop demo');
    await checkView(page, 'Voice demo');
    await click('#run');
    assert.equal(await page.locator('#run').textContent(), 'Restart');
    await checkView(page, 'Task demo');

    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [550, 384],
      [720, 560],
      [900, 600],
      [844, 390],
      [940, 762],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto('about:blank');
      await page.goto(studio + '?lang=en#director');
      for (const selector of [
        '#embed',
        '#close',
        '#direct',
        'nav [data-mode=eyes]',
        'nav [data-mode=uses]',
      ]) {
        await click(selector);
        await checkView(page, selector);
      }
    }
    assert.deepEqual(errors, []);
    console.log('Studio language, director links, live labels and English layouts passed.');
  } finally {
    await browser.close();
  }
})();
