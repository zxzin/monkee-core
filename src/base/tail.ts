export type TailPoint = { x: number; y: number };

export type TailGesture = {
  side?: number;
  reach?: number;
  lift?: number;
  curl?: number;
  mirror?: boolean;
  target?: TailPoint;
};

export const REST_TAIL_PATH = 'M.56.70C.48 1.05.79 1.35 1.1 1.23C1.34 1.14 1.38.94 1.28.79';
const start = { x: .56, y: .70 };
const at = (x: number, y: number) => ({ x, y });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: TailPoint, b: TailPoint, t: number) => at(mix(a.x, b.x, t), mix(a.y, b.y, t));
const unit = (value: number, low = -1) => Math.max(low, Math.min(1, value));

// Split the original outer curve at its midpoint so the tip can form its own grip.
const rest = [
  at(.48, 1.05), at(.79, 1.35), at(1.1, 1.23),
  at(1.22, 1.185), at(1.29, 1.1125), at(1.3175, 1.0325),
  at(1.345, .9525), at(1.33, .865), at(1.28, .79),
];
const right = [
  at(.50, 1.05), at(.84, 1.43), at(1.30, 1.19),
  at(1.61, 1.07), at(1.96, .78), at(2.03, .57),
  at(2.09, .36), at(1.96, .27), at(1.83, .37),
];
const left = [
  at(.62, 1.10), at(.13, 1.47), at(-.58, 1.33),
  at(-1.16, 1.23), at(-1.89, .85), at(-2.00, .62),
  at(-2.12, .40), at(-1.98, .29), at(-1.83, .37),
];

/** Coordinates are in head radii, in the same frame as the avatar SVG. */
export function poseTail({ side, reach = 0, lift = 0, curl = 0, mirror = false, target }: TailGesture = {}) {
  reach = unit(reach, 0);
  lift = unit(lift);
  curl = unit(curl);
  const flip = mirror ? -1 : 1;
  if (!reach && !lift && !curl && !mirror) return { d: REST_TAIL_PATH, tip: rest[8] };
  const localSide = unit((side ?? flip) * flip);
  const towardRight = (localSide + 1) / 2;
  const aim = target && at(target.x * flip, target.y);
  const coordinates = rest.map((home, index) => {
    const fraction = (index + 1) / rest.length;
    const tipWeight = fraction * fraction;
    const extended = between(left[index], right[index], towardRight);
    const p = between(home, extended, reach);
    p.y -= lift * .58 * tipWeight;
    // The outer knot stays round while the last segment curls toward the fruit.
    if (index >= 6) {
      const hook = (index - 5) / 3;
      p.x -= curl * .18 * hook * mix(1, localSide, reach);
      p.y += curl * .12 * hook;
    }
    return p;
  });
  if (aim && reach) {
    const tip = coordinates[8];
    const dx = aim.x - tip.x, dy = aim.y - tip.y;
    coordinates.forEach((p, index) => {
      const t = (index + 1) / rest.length;
      const weight = reach * t * t * (3 - 2 * t);
      p.x += dx * weight;
      p.y += dy * weight;
    });
  }
  const xy = (p: TailPoint) => `${+(p.x * flip).toFixed(4)} ${+p.y.toFixed(4)}`;
  const tip = coordinates[8];
  const curves = [0, 3, 6].map(i => 'C' + coordinates.slice(i, i + 3).map(xy).join(' ')).join('');
  return { d: 'M' + xy(start) + curves, tip: at(+(tip.x * flip).toFixed(4), +tip.y.toFixed(4)) };
}
