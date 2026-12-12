import assert from 'node:assert/strict';
import test from 'node:test';
import { poseTail } from '../src/base/tail.ts';
import { createTailSpring } from '../src/tail-spring.ts';

const atRest = poseTail();
const target = { x: 1.64, y: -0.78 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const coordinates = ({ d }) => d.match(/-?(?:\d*\.)?\d+/g).map(Number);
const checkShape = (shape, base) => {
  assert.doesNotMatch(shape.d, /NaN|Infinity/);
  const p = coordinates(shape);
  assert.ok([14, 20].includes(p.length));
  assert.deepEqual(p.slice(0, 2), coordinates(base).slice(0, 2));
  assert.deepEqual(p.slice(-2), [shape.tip.x, shape.tip.y]);
};
const dynamic = (t) =>
  poseTail({ reach: 0.25, curl: 0.55 * Math.sin(t * 6), lift: 0.2 * Math.cos(t * 8) });

test('idle and reset preserve exact authored and moving paths', () => {
  const s = createTailSpring();
  for (const b of [
    atRest,
    dynamic(0.42),
    poseTail({ mirror: true }),
    poseTail({ reach: 1, target: { x: 2.1, y: -0.35 } }),
  ]) {
    assert.equal(s.step(1 / 30, b), b);
    s.step(1 / 60, b, target);
    s.reset();
    assert.equal(s.step(1 / 30, b), b);
  }
});

test('a press tracks a stationary grip while the base changes, then releases with two decaying overshoots', () => {
  const s = createTailSpring();
  const first = s.step(1 / 60, atRest, target);
  assert.ok(first.tip.y < atRest.tip.y && first.tip.y > target.y);
  let held;
  for (let i = 0; i < 36; i++) {
    const b = dynamic(i / 60);
    held = s.step(1 / 60, b, target);
    checkShape(held, b);
    if (i > 16) assert.ok(distance(held.tip, target) < 0.001);
  }
  assert.deepEqual(s.step(0, dynamic(35 / 60)), held);
  const samples = [];
  for (let i = 1; i <= 90; i++) {
    const b = dynamic((35 + i) / 60),
      tail = s.step(1 / 60, b);
    checkShape(tail, b);
    samples.push(tail.tip.y - b.tip.y);
    if (i >= 80) assert.equal(tail, b);
  }
  assert.ok(samples[9] > 0.2);
  assert.ok(samples[20] < -0.035 && Math.abs(samples[20]) < samples[9]);
  assert.ok(Math.abs(samples[40]) < 0.015);
});

test('finger travel crosses below the face, limits stretch and supports a mirrored root', () => {
  const b = poseTail({ mirror: true }),
    s = createTailSpring();
  const near = s.step(0.5, b, { x: 1.81, y: 0.55 });
  assert.ok(near.tip.x > 1.76 && near.tip.x < 1.81);
  for (const p of [
    { x: -1e6, y: -9 },
    { x: 0, y: -0.7 },
    { x: 9, y: 1e6 },
    { x: -2, y: 0 },
  ]) {
    for (let i = 0; i < 35; i++) {
      const shape = s.step(1 / 60, b, p),
        { x, y } = shape.tip;
      checkShape(shape, b);
      assert.ok(Math.abs(x) <= 1.94 && y >= -1.25 && y <= 1.62);
      assert.ok(Math.hypot(x, y) > 1.04);
    }
  }
  assert.equal(s.step(4, b), b);
});

test('low frame rates and irregular frame partitions preserve phase', () => {
  function run(steps) {
    const s = createTailSpring();
    for (const dt of steps) s.step(dt, atRest, target);
    for (const dt of steps) s.step(dt, atRest);
    return s.step(0, atRest);
  }
  const exact = run([0.2]);
  for (const parts of [Array(12).fill(1 / 60), Array(3).fill(1 / 15), [0.011, 0.12, 0.069]]) {
    assert.deepEqual(run(parts), exact);
  }
});

test('an interrupted release can be re-grabbed, malformed input stays finite and instances remain isolated', () => {
  const a = createTailSpring(),
    b = createTailSpring();
  a.step(0.3, atRest, target);
  const rebound = a.step(0.075, atRest);
  assert.deepEqual(a.step(0, atRest, { x: -1.5, y: 0.1 }), rebound);
  assert.equal(b.step(1 / 60, atRest), atRest);
  for (const dt of [NaN, -1, Infinity, 0.001, 2])
    checkShape(a.step(dt, atRest, { x: NaN, y: 1 }), atRest);
  assert.equal(a.step(1, atRest), atRest);
});
