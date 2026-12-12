// Run after building with: node qa/verify.cjs
// Isolated Chromium; only the single classic bundle is injected into about:blank.
// Advancement controls animation time; all SVG, layout, paint and hit tests are native.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const sharp = require('sharp');
const build = fs.readFileSync(path.join(__dirname, '../dist/monkee.js'), 'utf8');
const report = {
  sha256: crypto.createHash('sha256').update(build).digest('hex'),
  checks: [],
  errors: [],
  network: [],
  events: [],
  artifacts: [],
};
const save = (name, buffer) => {
  fs.writeFileSync(path.join(__dirname, name), buffer);
  report.artifacts.push(name);
};
const check = (id, ok, detail = {}) => {
  const item = { id, ok: !!ok, detail };
  report.checks.push(item);
  if (!ok) console.error('FAIL', id, JSON.stringify(detail).slice(0, 500));
};
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const extent = (list) => Math.max(...list) - Math.min(...list);
const states = ['idle', 'listening', 'thinking', 'speaking', 'working', 'success', 'error', 'sleeping'];
const changed = async (a, b) => {
  const [x, y] = await Promise.all([a, b].map((buffer) => sharp(buffer).removeAlpha().raw().toBuffer()));
  if (x.length !== y.length) throw Error('Incompatible capture sizes');
  let count = 0;
  for (let i = 0; i < x.length; i += 3)
    if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 32)
      count++;
  return count;
};
function fixture() {
  let serial = 0,
    now = 12000;
  const frames = new Map();
  window.pending = () => frames.size;
  window.requestAnimationFrame = (cb) => {
    frames.set(++serial, cb);
    return serial;
  };
  window.cancelAnimationFrame = (id) => frames.delete(id);
  performance.now = () => now;
  Date.now = () => 1800000000000 + now;
  window.advance = (n = 1) => {
    for (let i = 0; i < n; i++) {
      now += 17;
      for (const [id, fn] of [...frames]) if (frames.delete(id)) fn(now);
    }
  };
  window.$ = (id) => document.getElementById(id);
  window.make = (id, attrs = {}, column = 0, row = 0) => {
    const el = document.createElement('monkee-character');
    el.id = id;
    el.style.cssText =
      'position:absolute;left:' + (40 + 230 * column) + 'px;top:' + (42 + 230 * row) + 'px';
    for (const [key, value] of Object.entries({
      size: 160,
      color: '#28c7a5',
      hat: 'none',
      seed: 23,
      ...attrs,
    }))
      el.setAttribute(key, String(value));
    el.addEventListener('monkee-react', (event) =>
      events.push({ target: event.currentTarget.id, type: event.detail?.type, t: performance.now() }),
    );
    document.body.append(el);
    return el;
  };
  window.events = [];
  window.sample = (id = 'a') => {
    const el = $(id),
      root = el.shadowRoot,
      query = (sel) => root.querySelector(sel);
    const head = query('[data-head]'),
      tail = query('[data-tail]'),
      matrix = head.getScreenCTM();
    const screen = (element, p = new DOMPoint()) => p.matrixTransform(element.getScreenCTM());
    const xy = (p) => [p.x, p.y];
    const local = (p) => xy(p.matrixTransform(matrix.inverse()));
    const center = (rect) => new DOMPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    const bounds = head.getBoundingClientRect(),
      origin = center(bounds);
    const eyes = [...root.querySelectorAll('[data-eye-side]')].map((eye) => {
      const b = eye.getBoundingClientRect();
      return { pos: local(center(b)), width: b.width, height: b.height };
    });
    const tip = screen(tail, tail.getPointAtLength(tail.getTotalLength()));
    const ear = [...root.querySelectorAll('[data-ear]')].map((ear) =>
      xy(center(ear.getBoundingClientRect())),
    );
    const hat = query('[data-hat-style]');
    return {
      t: now,
      queue: pending(),
      size: el.getBoundingClientRect().width,
      color: getComputedStyle(head).fill,
      hat: hat?.dataset.hatStyle ?? null,
      head: xy(origin),
      radius: bounds.width / 2,
      angle: Math.atan2(matrix.b, matrix.a),
      eyes,
      ear,
      gaze: eyes.map((e) => e.pos[0]).reduce((a, b) => a + b, 0) / eyes.length,
      tip: xy(tip),
      tail: local(tip),
      tailLength: tail.getTotalLength(),
      svgCount: root.querySelectorAll('svg').length,
    };
  };
  window.trace = (n, id = 'a', stride = 1) => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      advance(stride);
      rows.push(sample(id));
    }
    return rows;
  };
  window.hit = (part) => {
    const root = $('a').shadowRoot;
    const head = root.querySelector('[data-head]');
    const shape = root.querySelector(
      part === 'ear' ? '[data-ear] path' : part === 'tail' ? '[data-tail]' : '[data-head]',
    );
    const bounds = shape.getBoundingClientRect();
    const covers = (node, p) => node.isPointInFill(p.matrixTransform(node.getScreenCTM().inverse()));
    if (part === 'tail') {
      const len = shape.getTotalLength();
      for (const ratio of [1, 0.98, 0.94, 0.87, 0.8, 0.71, 0.62]) {
        const p = shape.getPointAtLength(ratio * len).matrixTransform(shape.getScreenCTM());
        if (!covers(head, p)) return [p.x, p.y];
      }
      throw Error('Tail is occluded');
    }
    if (part === 'face') return [bounds.x + bounds.width / 2, bounds.y + bounds.height * 0.66];
    for (const fy of [0.5, 0.59, 0.35, 0.74])
      for (let i = 2; i < 17; i++) {
        const p = new DOMPoint(bounds.x + (bounds.width * i) / 20, bounds.y + bounds.height * fy);
        if (covers(shape, p) && !covers(head, p)) return [p.x, p.y];
      }
    throw Error('No exposed ear geometry');
  };
}
async function setup(browser) {
  const context = await browser.newContext({
    viewport: { width: 940, height: 490 },
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
    deviceScaleFactor: 2,
  });
  await context.route('**/*', (route) => {
    report.network.push(route.request().resourceType());
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.errors.push(msg.text().slice(0, 260));
  });
  await page.setContent(
    '<!doctype html><html><meta charset="utf-8"><style>body{margin:0;background:#fffdf6;color:#273832;font:600 16px system-ui}label{position:absolute;text-align:center;width:160px}</style><body></body></html>',
  );
  await page.evaluate(fixture);
  await page.addScriptTag({ content: build });
  return page;
}
const snap = (p, col = 0, row = 0) =>
  p.screenshot({ clip: { x: 10 + col * 230, y: 12 + row * 230, width: 220, height: 220 } });
const skip = (p, n = 1) => p.evaluate((n) => advance(n), n);
const reset = async (p, attr = {}) =>
  p.evaluate((a) => {
    document.body.replaceChildren();
    make('a', a);
    advance(6);
    return sample();
  }, attr);
const inspect = (p, id = 'a') => p.evaluate((id) => sample(id), id);
const observe = (p, n = 30) => p.evaluate((n) => trace(n), n);
async function stateGrid(p) {
  await p.evaluate((states) => {
    for (const [i, state] of states.entries()) {
      const col = i % 4,
        row = Math.floor(i / 4),
        label = document.createElement('label');
      label.style.left = 40 + 230 * col + 'px';
      label.style.top = 205 + 230 * row + 'px';
      label.textContent = state;
      document.body.append(label);
      make(state, { state, hat: 'cap' }, col, row);
    }
  }, states);
  const active = await p.evaluate(() => pending());
  check('lifecycle.sharedClock', active === 1, { active });
  const pictures = [];
  for (const [i, count] of [8, 11, 17].entries()) {
    await skip(p, count);
    const png = await p.screenshot();
    if (i === 1) save('states.png', png);
    pictures.push(
      await Promise.all(
        states.map((s, j) =>
          sharp(png)
            .extract({
              left: (38 + (j % 4) * 230) * 2,
              top: (39 + Math.floor(j / 4) * 230) * 2,
              width: 328,
              height: 328,
            })
            .png()
            .toBuffer(),
        ),
      ),
    );
  }
  for (let i = 1; i < states.length; i++) {
    let min = Infinity,
      closest;
    for (let j = 0; j < i; j++) {
      let diff = 0;
      for (const row of pictures) diff += await changed(row[i], row[j]);
      if (diff < min) {
        min = diff;
        closest = states[j];
      }
    }
    check('state.' + states[i], min > 150, { closest, changedAcrossFrames: min });
  }
  // Set all eight states on a single mounted element and verify actual repaint.
  await reset(p, { hat: 'beret' });
  let image = await snap(p);
  for (const state of [...states.slice(1), 'idle']) {
    await p.evaluate((state) => {
      $('a').setAttribute('state', state);
      advance(16);
    }, state);
    const next = await snap(p);
    const pixels = await changed(image, next);
    check('switch.' + state, pixels > 120, { pixels });
    image = next;
  }
}
async function attributes(p) {
  const first = await reset(p, { static: '' });
  check('size.160', Math.abs(first.size - 160) < 0.1, { width: first.size });
  check('color.initial', first.color === 'rgb(40, 199, 165)', { fill: first.color });
  const frames = [await snap(p)];
  for (const hat of ['cap', 'beret', 'none']) {
    const pose = await p.evaluate((h) => {
      $('a').setAttribute('hat', h);
      advance(5);
      return sample();
    }, hat);
    const next = await snap(p),
      pixels = await changed(frames.at(-1), next);
    check('hat.' + hat, (pose.hat ?? 'none') === hat && pixels > 150, { hat: pose.hat, pixels });
    frames.push(next);
  }
  const restored = await changed(frames[0], frames.at(-1));
  check('hat.restore', restored < 25, { restored });
  const updated = await p.evaluate(() => {
    $('a').setAttribute('color', '#9465ed');
    advance(6);
    return sample();
  });
  const pixels = await changed(frames.at(-1), await snap(p));
  check('color.updated', updated.color === 'rgb(148, 101, 237)' && pixels > 500, {
    fill: updated.color,
    pixels,
  });
  const resized = await p.evaluate(() => {
    $('a').setAttribute('size', '112');
    advance(10);
    return sample();
  });
  check('size.updated', Math.abs(resized.size - 112) < 0.1 && resized.radius < first.radius * 0.8, {
    width: resized.size,
    radii: [first.radius, resized.radius],
  });
}
async function motion(p) {
  for (const action of ['wink', 'wave', 'jump']) {
    const neutral = await reset(p);
    await p.evaluate((name) => $('a').play(name), action);
    const rows = await observe(p, 49);
    if (action === 'wink') {
      const ratio = Math.min(
        ...rows.map(
          (r) =>
            Math.min(...r.eyes.map((e) => e.height)) / Math.max(0.001, ...r.eyes.map((e) => e.height)),
        ),
      );
      check('play.wink', ratio < 0.62, { minEyeRatio: ratio });
    }
    if (action === 'wave') {
      const travel = Math.max(...rows.map((r) => distance(r.tail, neutral.tail) * r.radius));
      const arc = extent(rows.map((r) => r.tail[1])) * neutral.radius;
      check('play.wave', travel > 9 && arc > 6, { travel, arc });
    }
    if (action === 'jump') {
      const up = neutral.head[1] - Math.min(...rows.map((r) => r.head[1]));
      const end = await p.evaluate(() => {
        advance(55);
        return sample();
      });
      check('play.jump', up > 6 && Math.abs(end.head[1] - neutral.head[1]) < 5, {
        up,
        residual: end.head[1] - neutral.head[1],
      });
    }
  }
  await reset(p);
  const looks = await p.evaluate(() => {
    const poses = [];
    for (const point of [[2, 40], [850, 400], null]) {
      if (point) $('a').lookAt(...point);
      else $('a').lookAt(null);
      advance(point ? 24 : 105);
      poses.push(sample());
    }
    return poses;
  });
  const x = looks.map((r) => r.gaze),
    y = looks.map((r) => r.eyes.reduce((v, e) => v + e.pos[1] / 2, 0));
  check('lookAt.viewport', x[0] < -0.06 && x[1] > 0.06 && y[0] < y[1] - 0.02, { x, y });
  check('lookAt.release', Math.abs(x[2]) < 0.055, { x });
  const baseline = await p.evaluate(() => {
    document.body.replaceChildren();
    make('a', { state: 'speaking' });
    make('b', { state: 'speaking' }, 1);
    advance(8);
    return sample();
  });
  const levels = await p.evaluate(() => {
    const readings = [];
    for (let i = 0; i < 84; i++) {
      const value = i < 28 ? 0 : i < 56 ? 1 : 0;
      $('a').setLevel(value);
      $('b').setLevel(0);
      advance();
      readings.push([sample('a'), sample('b')]);
    }
    return readings;
  });
  const variation = levels.map(
    ([a, b]) =>
      Math.abs(a.head[1] - b.head[1]) +
      Math.abs(a.angle - b.angle) * baseline.radius +
      distance(a.tail, b.tail) * a.radius +
      Math.abs(a.eyes[0].height - b.eyes[0].height) +
      Math.abs(a.ear[0][1] - b.ear[0][1]),
  );
  const low = Math.max(...variation.slice(5, 26)),
    high = Math.max(...variation.slice(28, 56));
  check('setLevel.speaking', high > 1 && high > low + 0.5, { low, high });
}
async function properties(p) {
  const defaults = await p.evaluate(() => {
    const el = document.createElement('monkee-character');
    el.id = 'a';
    document.body.append(el);
    advance(12);
    const { size, hat, color } = sample();
    return { size, hat, color, state: el.state };
  });
  check(
    'defaults',
    defaults.size === 180 &&
      defaults.hat === 'cap' &&
      defaults.color === 'rgb(66, 217, 188)' &&
      defaults.state === 'idle',
    defaults,
  );
  await reset(p, { static: '' });
  const initial = await snap(p);
  const speaking = await p.evaluate(() => {
    $('a').state = 'speaking';
    advance(3);
    return $('a').state;
  });
  const sleeping = await p.evaluate(() => {
    $('a').state = 'sleeping';
    advance(3);
    return $('a').state;
  });
  const changedState = await changed(initial, await snap(p));
  check('property.state', speaking === 'speaking' && sleeping === 'sleeping' && changedState > 60, {
    speaking,
    sleeping,
    changedState,
  });
  const neutral = await p.evaluate(() => {
    $('a').state = 'idle';
    $('a').expression = 'neutral';
    advance(3);
    return sample();
  });
  const previous = await snap(p);
  const painted = await p.evaluate(() => {
    $('a').expression = 'smile';
    advance(3);
    return { pose: sample(), name: $('a').expression };
  });
  const pixels = await changed(previous, await snap(p));
  const widthRatio = painted.pose.eyes[0].width / neutral.eyes[0].width;
  check('property.expression', painted.name === 'smile' && widthRatio > 1.2 && pixels > 60, {
    name: painted.name,
    widthRatio,
    pixels,
  });
  await p.evaluate(() => {
    $('a').expression = 'auto';
    advance(3);
  });
  const resetDelta = await changed(previous, await snap(p));
  check('property.auto', resetDelta < 25, { resetDelta });
}
async function follow(p) {
  const rows = [];
  for (const mode of ['page', 'local', 'none']) {
    await p.mouse.move(880, 440);
    const initial = await reset(p, { follow: mode });
    await p.mouse.move(790, 64);
    await skip(p, 21);
    const far = await inspect(p);
    await p.mouse.move(initial.head[0] - 0.85 * initial.radius, initial.head[1]);
    await skip(p, 22);
    const near = await inspect(p);
    rows.push({ mode, initial: initial.gaze, far: far.gaze, near: near.gaze });
  }
  const [global, local, none] = rows;
  check('follow.page', global.far > 0.06 && global.near < -0.035, global);
  check('follow.local', Math.abs(local.far) < 0.05 && local.near < -0.035, local);
  check('follow.none', Math.abs(none.far) < 0.05 && Math.abs(none.near) < 0.05, none);
}
async function isolation(p) {
  await reset(p, { state: 'working' });
  await p.evaluate(() => {
    make('b', { state: 'idle', static: '', hat: 'beret', color: '#bb76ec' }, 1);
    advance(10);
  });
  const startA = await snap(p),
    startB = await snap(p, 1);
  await p.evaluate(() => {
    $('a').state = 'success';
    $('a').play('jump');
    $('a').lookAt(780, 125);
    advance(12);
  });
  const activeDiff = await changed(startA, await snap(p)),
    staticDiff = await changed(startB, await snap(p, 1));
  check('isolation.oneAnimated', activeDiff > 200 && staticDiff === 0, { activeDiff, staticDiff });
  await p.evaluate(() => {
    $('a').lookAt(null);
    $('a').state = 'working';
    advance(4);
    $('a').pause();
  });
  const pauseImage = await snap(p);
  await skip(p, 53);
  const pausedPixels = await changed(pauseImage, await snap(p)),
    pausedQueue = await p.evaluate(() => pending());
  check('pause.frozen', pausedPixels === 0 && !pausedQueue, { pausedPixels, pausedQueue });
  await p.evaluate(() => {
    $('a').resume();
    advance(15);
  });
  const resumedPixels = await changed(pauseImage, await snap(p));
  check('resume.renders', resumedPixels > 70, { resumedPixels });
  const result = await p.evaluate(() => {
    const a = $('a'),
      b = $('b'),
      roots = [a.shadowRoot, b.shadowRoot];
    let maxPending = 0,
      maxSvg = 0;
    for (let i = 0; i < 12; i++) {
      a.remove();
      b.remove();
      advance(2);
      maxPending = Math.max(maxPending, pending());
      document.body.append(a, b);
      advance(4);
      maxSvg = Math.max(maxSvg, sample('a').svgCount);
    }
    const row = sample(),
      same = roots[0] === a.shadowRoot && roots[1] === b.shadowRoot;
    const valid = a.shadowRoot.querySelectorAll('[data-head]').length === 1;
    a.remove();
    b.remove();
    advance(6);
    return { same, maxPending, maxSvg, valid, frames: pending(), reconnectedWidth: row.size };
  });
  check(
    'lifecycle.unmount',
    !result.frames && !result.maxPending && result.valid && result.reconnectedWidth === 160,
    result,
  );
}
async function interactions(p) {
  await p.mouse.move(900, 465);
  for (const [part, event] of [
    ['face', 'tap'],
    ['ear', 'ear'],
    ['tail', 'tailend'],
    ['face', 'pet'],
  ]) {
    await reset(p);
    const target = await p.evaluate((part) => hit(part), part);
    await p.mouse.move(...target);
    await skip(p, 6);
    const hit = await p.evaluate((part) => window.hit(part), part);
    await p.mouse.move(...hit);
    const start = await p.evaluate(() => {
      events.length = 0;
      return sample();
    });
    const startImage = await snap(p);
    await p.mouse.down();
    await skip(p, 3);
    if (part === 'tail') {
      // Keep the target clear of the eyes and the ear exclusion zone.
      const goal = [start.head[0] + start.radius * 1.7, start.head[1] - start.radius * 0.23];
      const begin = distance(start.tip, goal);
      for (let j = 1; j <= 14; j++) {
        await p.mouse.move(
          hit[0] + ((goal[0] - hit[0]) * j) / 14,
          hit[1] + ((goal[1] - hit[1]) * j) / 14,
        );
        await skip(p, 2);
      }
      await skip(p, 7);
      const end = await inspect(p);
      const final = distance(end.tip, goal);
      const moved = distance(start.tail, end.tail) * start.radius;
      check('drag.tailFollows', moved > 10 && final < 2, { goal, begin, final, moved });
      save('tail-drag.png', await snap(p));
    }
    if (event === 'pet') {
      for (let j = 0; j < 16; j++) {
        await p.mouse.move(hit[0] + Math.sin(j * 0.85) * 4, hit[1] - 1);
        await skip(p, 3);
      }
    }
    await p.mouse.up();
    await skip(p, 9);
    const reaction = await p.evaluate(() => events.slice());
    report.events.push({ part, event, received: reaction });
    const types = reaction.map((e) => e.type);
    const expected = part === 'tail' ? ['tailstart', 'tailend'] : [event];
    const valid =
      expected.every((type) => types.filter((t) => t === type).length === 1) &&
      reaction.every((e) => e.target === 'a');
    check(
      'event.' + event,
      valid && (part !== 'tail' || types.indexOf('tailstart') < types.indexOf('tailend')),
      { types, hit },
    );
    const next = await snap(p),
      pixels = await changed(startImage, next);
    check('gesture.' + event, pixels > 70, { pixels });
    if (event === 'tap' || event === 'ear') save(event + '.png', next);
    await p.mouse.move(900, 465);
    await skip(p, 90);
    if (part === 'tail') {
      const returned = await inspect(p);
      const gap = distance(returned.tail, start.tail) * start.radius;
      check('drag.recoil', gap < 6, { gap });
    }
  }
}
async function accessibility(p) {
  await reset(p, { state: 'working', static: '' });
  const one = await snap(p);
  await skip(p, 107);
  const pixels = await changed(one, await snap(p)),
    queue = await p.evaluate(() => pending());
  check('static.freeze', pixels === 0 && !queue, { pixels, queue });
  await p.evaluate(() => {
    $('a').removeAttribute('static');
    advance(18);
  });
  const live = await changed(one, await snap(p));
  check('static.release', live > 50, { live });
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForTimeout(80);
  await skip(p, 15);
  const reduced = await snap(p);
  await skip(p, 95);
  const delta = await changed(reduced, await snap(p)),
    pending = await p.evaluate(() => window.pending());
  check('motion.reduce', delta === 0 && pending === 0, { delta, pending });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.waitForTimeout(80);
  await skip(p, 19);
  const resumed = await changed(reduced, await snap(p));
  check('motion.restore', resumed > 50, { resumed });
}
(async () => {
  const browser = await chromium.launch({
    args: [
      '--disable-background-networking',
      '--no-proxy-server',
      '--host-resolver-rules=MAP * ~NOTFOUND',
    ],
  });
  report.chromium = browser.version();
  try {
    for (const test of [
      stateGrid,
      attributes,
      properties,
      motion,
      follow,
      isolation,
      interactions,
      accessibility,
    ]) {
      const p = await setup(browser);
      try {
        await test(p);
      } catch (error) {
        check(test.name, false, { error: error.stack });
        report.errors.push(error.stack);
      } finally {
        await p.context().close();
      }
    }
    check('offline.bundle', !report.network.length && !report.errors.length, {
      errors: report.errors.length,
      requests: report.network.length,
    });
  } finally {
    await browser.close();
    report.summary = { passed: report.checks.filter((x) => x.ok).length, total: report.checks.length };
    fs.writeFileSync(
      path.join(__dirname, 'report.json'),
      JSON.stringify(report, (_, v) => (typeof v === 'number' ? +v.toFixed(5) : v), 2) + '\n',
    );
    console.log(report.summary);
    if (report.summary.passed < report.summary.total) process.exitCode = 1;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
