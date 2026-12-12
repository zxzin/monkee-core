const { chromium } = require('playwright');
const fs = require('node:fs'),
  assert = require('node:assert/strict'),
  url = require('node:url');
const checks = [],
  errors = [],
  network = [];
const check = (tag, value) => {
  assert.ok(value, tag);
  checks.push(tag);
};
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: width < 500,
        acceptDownloads: true,
      });
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (q) => {
        if (q.url().startsWith('http')) network.push(q.url());
      });
      await page.goto(url.pathToFileURL(process.cwd() + '/index.html').href);
      page.setDefaultTimeout(3500);
      const el = page.locator('#star'),
        click = async (s) => (width < 500 ? page.tap(s) : page.click(s));
      await page.waitForTimeout(1660);
      await page.screenshot({ path: 'qa/rest-' + width + '.png' });
      await click('[data-color="#af83ff"]');
      await click('[data-hat="beret"]');
      check(
        'palette ' + width,
        await el.evaluate(
          (a) =>
            a.color === '#af83ff' &&
            a.hat === 'beret' &&
            a.shadowRoot.querySelector('[data-head]').getAttribute('fill') === '#af83ff',
        ),
      );
      await click('#theme');
      await click('nav [data-mode=eyes]');
      for (const exp of [
        'love',
        'star',
        'suspect',
        'sleep',
        'smile',
        'dizzy',
        'neutral',
        'squeeze',
        'wink',
        'focus',
        'surprise',
        'sad',
        'love',
      ]) {
        await click('[data-value=' + exp + ']');
        check('preset ' + exp + ' ' + width, await el.evaluate((a, x) => a.expression === x, exp));
      }
      await page.waitForTimeout(380);
      await page.screenshot({ path: 'qa/light-' + width + '.png' });
      await click('#embed');
      const code = await page.locator('#snippet').textContent();
      check(
        'export settings ' + width,
        code.includes('hat="beret"') &&
          code.includes('color="#af83ff"') &&
          code.includes('expression="love"'),
      );
      const dl = page.waitForEvent('download');
      await click('#download');
      const saved = await dl;
      check(
        'export file ' + width,
        saved.suggestedFilename() === 'monkee.js' &&
          fs.readFileSync(await saved.path()).equals(fs.readFileSync('dist/monkee.js')),
      );
      await click('#close');
      await click('#theme');
      await click('[data-mode=uses]');
      await click('#say');
      await page.waitForTimeout(190);
      check(
        'drive voice ' + width,
        (await page
          .locator('#bars i')
          .first()
          .evaluate((i) => i.style.transform)) !== '',
      );
      await click('#run');
      await page.waitForTimeout(1960);
      check('task ' + width, (await page.locator('#taskActor').getAttribute('state')) === 'working');
      await page.screenshot({ path: 'qa/task-' + width + '.png' });
      const stats = await page.evaluate(async () => {
        const a = document.querySelector('#taskActor'),
          t = a.shadowRoot.querySelector('[data-tail]'),
          m = document.querySelector('#token');
        const samples = [];
        for (let i = 0; i < 130; i++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const b = m.getBoundingClientRect(),
            p = t.getPointAtLength(t.getTotalLength()).matrixTransform(t.getScreenCTM());
          samples.push({
            state: a.state,
            d: Math.hypot(p.x - (b.x + b.width / 2), p.y - (b.y + b.height / 2)),
            w: b.width,
          });
        }
        return samples;
      });
      const worst = Math.max(...stats.map((x) => x.d));
      console.log('grip', width, worst);
      check('slot anchored ' + width, stats.every((x) => x.w > 0) && worst < 0.1);
      await page.waitForSelector('#taskActor[state=success]');
      // Check the painted eyes at avatar sizes as well as the host's state.
      await page.waitForFunction(() =>
        [...document.querySelectorAll('#uses monkee-character')].every((actor) => {
          const face = actor.shadowRoot;
          const lids = [...face.querySelectorAll('[data-eye-side] path')];
          return lids.length === 2 && lids.every((lid) => lid.getBBox().height < .26) &&
            face.querySelector('[data-blush] ellipse').getBoundingClientRect().width > 0.05 * actor.clientWidth;
        }),
      );
      check('smiling at all sizes ' + width, (await page.locator('#uses monkee-character').count()) === 3);
      await page.screenshot({ path: 'qa/success-' + width + '.png' });
      await click('#embed');
      check(
        'slot in snippet ' + width,
        (await page.locator('#snippet').textContent()).includes('slot="tail"'),
      );
      await click('#close');
      await click('nav [data-mode=stage]');
      await click('[data-value=idle]');
      await click('#speed');
      await click('#auto');
      check('rotate ' + width, (await el.getAttribute('state')) === 'listening');
      await click('#auto');
      await click('[data-value=sleeping]');
      await page.waitForTimeout(370);
      const loc = await el.evaluate((a) => {
        const r = a.shadowRoot.querySelector('[data-head]').getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      });
      if (width < 500) await page.touchscreen.tap(...loc);
      else await page.mouse.click(...loc);
      check('wake ' + width, (await el.getAttribute('state')) === 'idle');
      check(
        'no overflow ' + width,
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      );
      await page.close();
    }
    check('no errors', !errors.length);
    check('no network', !network.length);
  } finally {
    console.log({ count: checks.length, errors, network });
    fs.writeFileSync('qa/page.json', JSON.stringify({ checks, errors, network }, null, 2));
    await browser.close();
  }
})();
