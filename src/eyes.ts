// Each contour starts at the upper centre, advances clockwise and has 48 knots.
// A lid can change its mind halfway through a transition without swapping SVG nodes.
export const expressions = [
  'auto',
  'neutral',
  'smile',
  'wink',
  'suspect',
  'focus',
  'surprise',
  'squeeze',
  'love',
  'star',
  'sad',
  'sleep',
  'dizzy',
] as const;
export type Expression = (typeof expressions)[number];
type Shape = Exclude<Expression, 'auto'>;
export type Side = -1 | 1;
type Pair = [number, number];
const { PI, sin, cos, abs } = Math;
const N = 48;
const neutralHalfWidth = 0.125;
const samples = (f: (i: number) => Pair) => Array.from({ length: N }, (_, i) => f(i));
const pill = (rx: number, ry: number, angle = 0, dy = 0) =>
  samples((i) => {
    const a = (i * PI * 2) / N;
    // Minkowski sum of an ellipse and a vertical / horizontal line segment.
    const r = Math.min(rx, ry);
    const x = r * sin(a) + (rx - r) * Math.max(-1, Math.min(1, 10 * sin(a)));
    const y = -r * cos(a) - (ry - r) * Math.max(-1, Math.min(1, 10 * cos(a)));
    return [x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle) + dy];
  });
// Keep the cap and centre knots aligned across all curved lids.
function sweep(nib: (u: number, theta: number) => Pair) {
  return samples((i) => {
    if (i < 8) return nib(i / 8, -PI / 2);
    if (i < 16) return nib(1, ((i - 8) * PI) / 8 - PI / 2);
    if (i < 32) return nib(1 - (i - 16) / 8, PI / 2);
    if (i < 40) return nib(-1, ((i - 32) * PI) / 8 + PI / 2);
    return nib((i - 48) / 8, -PI / 2);
  });
}
function arc(bend: number, tilt = 0, width = 0.225, weight = 0.067, dy = 0) {
  const length = width - weight;
  return sweep((u, theta) => {
    const phi = Math.atan2(4 * bend * u + tilt, length) + theta;
    return [length * u + weight * cos(phi), bend * (2 * u * u - 1) + tilt * u + dy + weight * sin(phi)];
  });
}
function smile(side: Side, amount = 1) {
  // Compress the upright eye to a round dot before curving it. The horizontal
  // sweep starts with the same radius so a reversal follows the same shapes.
  const dot = 0.137, close = 0.24;
  if (amount <= close) {
    const t = amount / close;
    const width = neutralHalfWidth + (dot - neutralHalfWidth) * t;
    const offset = side * (width - neutralHalfWidth);
    return pill(width, 0.3 + (dot - 0.3) * t).map(([x, y]): Pair => [x + offset, y]);
  }
  // A circular lid leaves room for a rounded inner edge even at the thickest point.
  const t = (amount - close) / (1 - close);
  const tip = dot + (0.065 - dot) * t;
  const span = 0.154 * t, rise = 0.092 * t ** 2.5;
  const radius = (span * span + rise * rise) / (2 * rise);
  const angle = Math.asin(span / radius);
  const tilt = -side * 0.077 * t;
  // Anchor the inner corner at the open eye's edge and lift the outer corner.
  const outward = side * (span * cos(tilt) + tip - neutralHalfWidth);
  return sweep((u, theta) => {
    const turn = angle * u;
    const weight = tip + 0.009 * t * cos((PI * u) / 2) ** 2;
    const x = radius * sin(turn) + weight * cos(turn + theta);
    const y = radius * (1 - cos(turn)) - rise + weight * sin(turn + theta);
    return [outward + x * cos(tilt) - y * sin(tilt), 0.081 * t + x * sin(tilt) + y * cos(tilt)];
  });
}
function outline(type: Shape, side: Side): Pair[] {
  switch (type) {
    case 'neutral':
      return pill(neutralHalfWidth, 0.3);
    case 'smile':
      return smile(side);
    case 'sleep':
      return arc(-0.045, 0, 0.19, 0.049, 0.082);
    case 'wink':
      return side === 1 ? arc(0.025, -0.025, 0.206, 0.052) : pill(0.126, 0.302, -0.06, -0.025);
    case 'suspect':
      return side === -1 ? pill(0.133, 0.295, -0.07, -0.041) : pill(0.158, 0.09, -0.19, 0.068);
    case 'focus':
      return pill(0.143, 0.187, side * 0.33, 0.035);
    case 'surprise':
      return pill(0.163, 0.327);
    case 'squeeze':
      return samples((i) => {
        const a = (i * 2 * PI) / N - PI / 2,
          u = sin(a);
        return [
          side * (0.264 * abs(u) - 0.132) +
            0.073 * sin(a) * 0.1 +
            (0.077 * cos(a)) / Math.sqrt(1 - 0.84 * u * u),
          u * 0.226,
        ];
      });
    case 'love':
      return samples((i) => {
        const a = (2 * PI * i) / N;
        return [
          0.247 * sin(a) ** 3,
          -0.014 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) - 0.038,
        ];
      });
    case 'star':
      return samples((i) => {
        const a = (2 * PI * i) / N;
        const r = 0.112 + 0.147 * Math.pow(cos(2 * a), 8);
        return [sin(a) * r, -1.09 * cos(a) * r];
      });
    case 'dizzy':
      return samples((i) => {
        // Follow the outside of the coil inwards, then return on the inside.
        const f = i < 24 ? i / 23 : (47 - i) / 23,
          a = -PI / 2 + f * PI * 3;
        const r = 0.219 - 0.169 * f + (i < 24 ? 0.031 : -0.031);
        return [cos(a) * r, sin(a) * r];
      });
    case 'sad':
      return arc(0.021, side * 0.081, 0.174, 0.071, 0.046);
  }
}
const library = new Map<string, Pair[]>();
function points(name: Shape, side: Side, flip = false) {
  const k = name + side + flip;
  let pts = library.get(k);
  if (!pts) {
    pts = outline(name, flip ? (-side as Side) : side);
    if (flip)
      pts = pts.map((_, i) => {
        const [x, y] = pts![(N - i) % N];
        return [-x, y];
      });
    library.set(k, pts);
  }
  return pts;
}
const rounded = (x: number) => Math.round(x * 10000) / 10000;
export function pathOf(pts: Pair[]) {
  const mid = (i: number, j: number) => rounded((pts[i][j] + pts[(i + 1) % N][j]) * 0.5);
  let path = 'M' + mid(N - 1, 0) + ' ' + mid(N - 1, 1) + 'Q';
  for (let i = 0; i < N; i++) {
    path += rounded(pts[i][0]) + ' ' + rounded(pts[i][1]) + ' ' + mid(i, 0) + ' ' + mid(i, 1) + ' ';
  }
  return path + 'Z';
}
export function createLid(side: Side) {
  const current: Pair[] = points('neutral', side).map(([x, y]) => [x, y]);
  let smileAmount: number | undefined = 0;
  let last = '',
    active = true,
    shape: Shape = 'neutral',
    mirrored = false,
    lastBlink = 0,
    rate = 28;
  return (name: Shape, dt: number, blink: number, flip = false, snap = false) => {
    const changed = name !== shape || flip !== mirrored;
    if (!snap && !active && !changed && blink === 0) return last;
    const goal = points(name, side, flip);
    const crease = points('sleep', side);
    // Ease back to open eyes a little more slowly than the initial squeeze.
    if (changed) rate = shape === 'smile' && name === 'neutral' ? 18 : 28;
    const blend = snap ? 1 : 1 - Math.exp(-dt * rate);
    const interrupted = changed && lastBlink > 0 && blink === 0;
    const target = name === 'smile' ? 1 : name === 'neutral' ? 0 : undefined;
    // Use the parametric curve for open ↔ smile. All other gestures blend
    // directly from the current contour, including interruptions of a blink.
    if (target === undefined || interrupted) smileAmount = undefined;
    let curved: Pair[] | undefined;
    if (target !== undefined && smileAmount !== undefined && smileAmount !== target && !snap) {
      smileAmount += (target - smileAmount) * blend;
      curved = smile(side, smileAmount);
    }
    let delta = 0;
    const visible = samples((i) => {
      const p = current[i],
        g = goal[i],
        c = crease[i];
      for (let j = 0; j < 2; j++) {
        if (interrupted) p[j] += ((j === 0 ? c[0] : c[1] * 0.59) - p[j]) * lastBlink;
        p[j] = curved ? curved[i][j] : p[j] + (g[j] - p[j]) * blend;
        delta = Math.max(delta, abs(g[j] - p[j]));
      }
      return [p[0] + (c[0] - p[0]) * blink, p[1] + (c[1] * 0.59 - p[1]) * blink];
    });
    if (delta <= 0.0003) smileAmount = target;
    active = delta > 0.0003 || blink > 0;
    shape = name;
    mirrored = flip;
    lastBlink = blink;
    return (last = pathOf(visible));
  };
}
