import { poseTail, REST_TAIL_PATH, type TailPoint } from './base/tail.ts';

type Tail = ReturnType<typeof poseTail>;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
const round = (n: number) => +n.toFixed(4) + 0; // Canonicalize signed zero as SVG does.
const smooth = (t: number) => t * t * (3 - 2 * t);

// Preserve precise picking through the ordinary range. The final .18 radii
// resist the pointer progressively, like pulling on the last bit of slack.
function rubber(v: number, lo: number, hi: number) {
  const core = clamp(v, lo + 0.18, hi - 0.18);
  return core + 0.18 * Math.tanh((v - core) / 0.18);
}
function lowerContour(x: number) {
  const side = smooth(clamp((Math.abs(x) - 0.86) / 0.62, 0, 1));
  return 1.16 - 0.25 * x * x - 2 * side;
}

// poseTail emits one M and three absolute cubics. Its compact rest path
// has two; split the second at t=.5 exactly as the original solver does.
function controls(d: string) {
  const p = d.match(/-?(?:\d*\.)?\d+/g)!.map(Number);
  if (d === REST_TAIL_PATH) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = p.slice(6);
    p.splice(
      8,
      6,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (x0 + 2 * x1 + x2) / 4,
      (y0 + 2 * y1 + y2) / 4,
      (x0 + 3 * x1 + 3 * x2 + x3) / 8,
      (y0 + 3 * y1 + 3 * y2 + y3) / 8,
      (x1 + 2 * x2 + x3) / 4,
      (y1 + 2 * y2 + y3) / 4,
      (x2 + x3) / 2,
      (y2 + y3) / 2,
      x3,
      y3,
    );
  }
  return p;
}
function deform(base: Tail, tip: TailPoint): Tail {
  const dx = tip.x - base.tip.x,
    dy = tip.y - base.tip.y;
  const bend = smooth(Math.min(1, Math.hypot(dx, dy) / 0.81));
  if (!bend) return base;
  const p = controls(base.d);
  const guide = controls(
    poseTail({
      mirror: p[0] < 0,
      side: clamp(tip.x, -1, 1),
      reach: 1,
      curl: 0.65,
      target: tip,
    }).d,
  );
  // Smooth weights keep the tip locked and the root tangent undisturbed.
  for (let j = 1; j < 9; j++) {
    const w = smooth((j - 1) / 7);
    for (const axis of [0, 1]) {
      const i = j * 2 + axis;
      const shifted = p[i] + w * (axis ? dy : dx);
      p[i] = round(shifted + bend * (guide[i] - shifted));
    }
  }
  p[18] = tip.x;
  p[19] = tip.y;
  const d =
    'M' + p.slice(0, 2).join(' ') + [2, 8, 14].map((i) => 'C' + p.slice(i, i + 6).join(' ')).join('');
  return { d, tip };
}

// Closed-form solution for a critically damped grip and underdamped release.
// Both use seconds so large frame intervals cannot inject numerical energy.
function spring(x: number, v: number, target: number, dt: number, held: boolean) {
  const decay = held ? 81 : 9;
  const w = held ? 0 : 18;
  const a = Math.exp(-decay * dt),
    b = Math.cos(w * dt),
    c = w ? Math.sin(w * dt) / w : dt;
  const offset = x - target;
  return [
    target + a * (b * offset + c * (v + decay * offset)),
    a * (b * v - c * ((w * w + decay * decay) * offset + decay * v)),
  ];
}

/** One spring per Monkee. Positions use the same local head radii as poseTail. */
export function createTailSpring() {
  let dx = 0,
    dy = 0,
    vx = 0,
    vy = 0,
    gripping = false;
  let last: TailPoint | undefined;
  function reset() {
    dx = dy = vx = vy = 0;
    last = undefined;
    gripping = false;
  }
  function step(dt: number, base: Tail, drag?: TailPoint): Tail {
    const held = !!drag && Number.isFinite(drag.x) && Number.isFinite(drag.y);
    if (!last && !held) return base;
    dt = Number.isFinite(dt) ? clamp(dt, 0, 2) : 0;
    const { x, y } = base.tip;
    let tx = 0,
      ty = 0;
    if (held) {
      // The grip follows an absolute point while the base continues moving.
      if (last) {
        dx += last.x - x;
        dy += last.y - y;
      }
      const gx = rubber(drag.x, -1.94, 1.94);
      tx = gx - x;
      ty = Math.max(lowerContour(gx), rubber(drag.y, -1.25, 1.62)) - y;
    } else if (gripping) {
      // Recoil is relative to each new pose. Never replay a stale rest pose.
      const limit = Math.max(1, Math.hypot(vx, vy) / 8);
      vx /= limit;
      vy /= limit;
    }
    gripping = held;
    [dx, vx] = spring(dx, vx, tx, dt, held);
    [dy, vy] = spring(dy, vy, ty, dt, held);
    if (!held && Math.hypot(dx, dy, vx / 20, vy / 20) < 0.0001) {
      reset();
      return base;
    }
    last = base.tip;
    // Project only the visible grip. The oscillation keeps its phase when
    // crossing behind the head or sliding along the lower contour.
    const px = clamp(x + dx, Math.min(x, -1.94), Math.max(x, 1.94));
    const slack = Math.max(0, lowerContour(x) - y) * (1 - smooth(Math.min(1, Math.hypot(dx, dy) / 0.5)));
    const py = clamp(Math.max(y + dy, lowerContour(px) - slack), Math.min(y, -1.25), Math.max(y, 1.62));
    return deform(base, { x: round(px), y: round(py) });
  }
  return { step, reset };
}
