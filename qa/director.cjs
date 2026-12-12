// Run from the project root after building index.html and dist/monkee.js.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const out = path.join(__dirname, 'director');
const checks = [],
  errors = [],
  network = [],
  layouts = [];
const report = { checks, errors, network, layouts };
const check = (label, pass, detail) => {
  assert.ok(pass, label + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
  checks.push(label);
};
const screen = (page, name) => page.screenshot({ path: path.join(out, name + '.png') });

async function studio(page, width) {
  const star = page.locator('#star');
  const click = (selector) => (width < 500 ? page.locator(selector).tap() : page.locator(selector).click());
  const ui = async (m, g, label) => {
    const actual = await star.evaluate((a) =>
      ['mustache', 'megaphone'].map((key) => ({
        property: a[key],
        attribute: a.hasAttribute(key),
        pressed: document.getElementById(key).getAttribute('aria-pressed'),
      })),
    );
    check(
      width + ' ' + label,
      [m, g].every(
        (on, i) =>
          actual[i].property === on && actual[i].attribute === on && actual[i].pressed === String(on),
      ),
      actual,
    );
  };
  const layout = async (label) => {
    const data = await page.evaluate(() => {
      const d = document.documentElement;
      const actor = document.querySelector('#star');
      const issues = [];
      const inspect = (key, el) => {
        const b = el.getBoundingClientRect();
        if (
          b.width &&
          b.height &&
          (b.x < -2 || b.right > innerWidth + 2 || b.y < -2 || b.bottom > innerHeight + 2)
        )
          issues.push([key, b.x, b.y, b.width, b.height]);
      };
      for (const el of document.querySelectorAll('button, #star, #code[open]'))
        inspect(el.id || el.textContent, el);
      for (const key of ['mustache', 'megaphone', 'rays']) {
        const el = actor.shadowRoot.querySelector('[data-' + key + ']');
        if (el && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) inspect(key, el);
      }
      return { issues, width: d.scrollWidth, height: d.scrollHeight, w: innerWidth, h: innerHeight };
    });
    layouts.push({ label, ...data });
    check(
      width + ' layout ' + label,
      data.width <= data.w + 1 && data.height <= data.h + 2 && !data.issues.length,
      data,
    );
  };
  const embed = async (m, g, label) => {
    await click('#embed');
    await page.locator('#code[open]').waitFor();
    // Parse the snippet as inert HTML. Bare flags and empty-string flags have the same semantics.
    const snippet = await page.locator('#snippet').evaluate((node) => {
      const dom = new DOMParser().parseFromString(node.textContent, 'text/html');
      const a = dom.querySelector('monkee-character');
      return (
        a && {
          state: a.getAttribute('state'),
          mustache: a.hasAttribute('mustache'),
          megaphone: a.hasAttribute('megaphone'),
        }
      );
    });
    check(
      width + ' snippet ' + label,
      snippet &&
        snippet.mustache === m &&
        snippet.megaphone === g &&
        (m && g ? snippet.state === 'speaking' : true),
      snippet,
    );
    if (m && g) {
      await layout('snippet');
      await screen(page, 'embed-' + width);
    }
    await click('#close');
    await page.locator('#code').waitFor({ state: 'hidden' });
  };
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await star.waitFor();
  await page.evaluate(async () => {
    await customElements.whenDefined('monkee-character');
    await document.fonts.ready;
  });
  await ui(false, false, 'initial');
  await layout('initial');
  await click('#direct');
  await ui(true, true, 'director');
  check(
    width + ' speaking',
    await star.evaluate((a) => a.state === 'speaking' && a.getAttribute('state') === 'speaking'),
  );
  await page.waitForFunction(() =>
    ['mustache', 'megaphone'].every((key) => {
      const el = document.querySelector('#star').shadowRoot.querySelector('[data-' + key + ']');
      if (!el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    }),
  );
  await page.waitForFunction(() =>
    document.querySelector('#star').shadowRoot.querySelector('[data-rays]').getBoundingClientRect().width > 0);
  await layout('director');
  await screen(page, 'speaking-' + width);
  await star.evaluate((a) => {
    window.emphasisCount = 0;
    a.addEventListener('monkee-react', (e) => {
      if (e.detail.type === 'emphasize') ++window.emphasisCount;
    });
  });
  await click('#emphasize');
  await page.waitForFunction(() => window.emphasisCount > 0);
  await page.waitForTimeout(150);
  check(
    width + ' single emphasis',
    await star.evaluate((a) => window.emphasisCount === 1 && a.state === 'speaking'),
  );
  await screen(page, 'emphasis-' + width);
  await layout('emphasis');
  await embed(true, true, 'both');
  await click('#mustache');
  await ui(false, true, 'megaphone only');
  await embed(false, true, 'megaphone only');
  await click('#megaphone');
  await ui(false, false, 'neither');
  await embed(false, false, 'neither');
  await click('#mustache');
  await ui(true, false, 'mustache only');
  await embed(true, false, 'mustache only');
  await screen(page, 'mustache-' + width);
  await click('#megaphone');
  await ui(true, true, 'both again');
}

// Use the downloadable component directly, so the studio's own audio demonstration
// cannot override test levels. Both copies receive identical frame times and seeds.
async function dynamics(page) {
  await page.setContent('<body style="margin:32px;background:#111;display:flex;gap:75px">');
  await page.addScriptTag({ path: path.join(root, 'dist/monkee.js') });
  await page.evaluate(() => {
    const copies = ['control', 'probe'].map((id) => {
      const a = document.createElement('monkee-character');
      a.id = id;
      a.follow = 'none';
      a.size = 260;
      a.setAttribute('seed', '7');
      a.mustache = true;
      a.megaphone = true;
      a.setLevel(0);
      document.body.append(a);
      return a;
    });
    // Capture only the prop's own geometry and presentation. Character-wide
    // breathing, translation and eye movements must not pass a prop test.
    function snapshot(actor) {
      const root = actor.shadowRoot;
      const local = (key) => {
        const el = root.querySelector('[data-' + key + ']');
        if (!el) return null;
        return JSON.stringify(
          [el, ...el.querySelectorAll('*')].map((n) => {
            const style = getComputedStyle(n);
            const box = n.getBBox?.();
            return [
              n.getAttribute('d'),
              n.getAttribute('points'),
              n.getAttribute('transform'),
              style.transform,
              style.opacity,
              style.display,
              style.visibility,
              style.strokeWidth,
              style.strokeDashoffset,
              box && [box.x, box.y, box.width, box.height],
            ];
          }),
        );
      };
      return { hair: local('mustache'), rays: local('rays'), horn: local('megaphone') };
    }
    window.measure = async (level, frames, state = 'speaking') => {
      const [control, probe] = copies;
      for (const actor of copies) if (actor.state !== state) actor.state = state;
      control.setLevel(0);
      probe.setLevel(level);
      let hair = 0,
        rays = 0,
        visible = 0,
        maxGripGap = 0;
      for (let i = 0; i < frames; i++) {
        await new Promise(requestAnimationFrame);
        const a = snapshot(control),
          b = snapshot(probe);
        hair += Number(a.hair !== b.hair);
        rays += Number(a.rays !== b.rays);
        const root = probe.shadowRoot,
          horn = root.querySelector('[data-megaphone]');
        const lines = root.querySelector('[data-rays]');
        if (
          lines &&
          lines.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          lines.getBoundingClientRect().width > 0
        )
          ++visible;
        if (!b.hair || !b.horn || !horn.getBoundingClientRect().width) throw Error('Missing prop');
        const tail = root.querySelector('[data-tail]'),
          handle = root.querySelector('[data-horn-handle]');
        const tip = tail.getPointAtLength(tail.getTotalLength()).matrixTransform(tail.getScreenCTM());
        const box = handle.getBoundingClientRect();
        maxGripGap = Math.max(
          maxGripGap,
          Math.hypot(
            Math.max(0, box.left - tip.x, tip.x - box.right),
            Math.max(0, box.top - tip.y, tip.y - box.bottom),
          ),
        );
      }
      return { frames, hair, rays, visible, maxGripGap };
    };
  });
  const measure = (...args) => page.evaluate((args) => window.measure(...args), args);
  const idle = await measure(0, 10, 'idle');
  await screen(page, 'idle');
  const quiet = await measure(0, 18);
  await screen(page, 'quiet');
  const loud = await measure(1, 27);
  await screen(page, 'loud');
  report.motion = { idle, quiet, loud };
  check('quiet actors match', !quiet.hair && !quiet.rays, quiet);
  check('volume moves mustache', loud.hair > 3, loud);
  check('volume moves sound lines', loud.rays > 3 && loud.visible > 0, loud);
  check('tail stays on the handle', Math.max(idle.maxGripGap, loud.maxGripGap, quiet.maxGripGap) < .1, loud);
  check('rest and silence keep the sound lines hidden', idle.visible === 0 && quiet.visible === 0);
  const freeze = await page.evaluate(async () => {
    const a = document.querySelector('#probe');
    const wait = async () => {
      for (let i = 0; i < 14; i++) await new Promise(requestAnimationFrame);
    };
    const read = () => a.shadowRoot.querySelector('svg').outerHTML;
    a.pause();
    const before = read();
    a.setLevel(0);
    const blocked = a.play('emphasize') === false;
    await wait();
    const frozen = a.paused && before === read();
    a.resume();
    a.setLevel(null);
    const accepted = a.play('emphasize') === true;
    await wait();
    return { blocked, frozen, accepted, moved: !a.paused && before !== read() };
  });
  report.pause = freeze;
  check('pause and resume', Object.values(freeze).every(Boolean), freeze);
  const bounds = await page.evaluate(() => {
    const actor = document.querySelector('#probe');
    actor.setAttribute('static', '');
    const root = actor.shadowRoot;
    // Compare in face coordinates so a tilted head does not distort the gap.
    function extent(node) {
      const b = node.getBBox();
      const local = root.querySelector('[data-head]').getCTM().inverse().multiply(node.getCTM());
      return [b.x, b.x + b.width].flatMap(x =>
        [b.y, b.y + b.height].map(y => new DOMPoint(x,y).matrixTransform(local).y));
    }
    const hair = root.querySelector('[data-mustache]');
    const curls = [...hair.querySelectorAll(':scope > g > path:first-child')];
    const colors = new Set([...hair.querySelectorAll('path,circle')].map(n => getComputedStyle(n).fill));
    let min = Infinity, samples = 0, joined = 0;
    const direction = [];
    for (const expression of actor.constructor.expressions.slice(1)) {
      actor.expression = expression;
      for (const level of [0, .5, 1]) {
        actor.setLevel(level);
        for (const pitch of [-1, 0, 1]) {
          actor.setPitch(pitch);
          const top = Math.min(...[...root.querySelectorAll('[data-mustache] path')].flatMap(extent));
          const bottom = Math.max(...[...root.querySelectorAll('[data-eye-side] path')].flatMap(extent));
          min = Math.min(min, top - bottom);
          const center = new DOMPoint(0, 1).matrixTransform(hair.getCTM());
          if (curls.length === 2 && curls.every(curl =>
            curl.isPointInFill(center.matrixTransform(curl.getCTM().inverse())))) joined++;
          samples++;
          if (expression === 'neutral' && level === 1) {
            direction.push(root.querySelector('[data-rays] path').getAttribute('d'));
          }
        }
      }
    }
    return { min, samples, joined, colors: [...colors], pitches: new Set(direction).size };
  });
  report.eyeClearance = bounds;
  check('banana tips clear all eye shapes', bounds.min > .05 && bounds.samples === 108, bounds);
  check('curls meet throughout speech', bounds.joined === bounds.samples, bounds);
  check('flat yellow mustache with just tips and speckles', bounds.colors.length === 3 &&
    bounds.colors.includes('rgb(255, 218, 63)') && bounds.colors.includes('rgb(157, 87, 39)') &&
    bounds.colors.includes('rgb(195, 118, 37)'), bounds);
  check('pitch changes projected sound direction', bounds.pitches === 3, bounds);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 640],
      [730, 400],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500 });
      page.setDefaultTimeout(4500);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (q) => {
        if (/^https?:/.test(q.url())) network.push(q.url());
      });
      try {
        if (width === 730) await dynamics(page);
        else await studio(page, width);
      } catch (e) {
        await screen(page, 'failed-' + width).catch(() => {});
        throw e;
      } finally {
        await page.close();
      }
    }
    check('no page errors', !errors.length, errors);
    check('offline', !network.length, network);
    report.passed = true;
  } catch (e) {
    report.failure = e.message;
    throw e;
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('Director checks', checks.length, report.motion, errors, network);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
