import type { Pose, Point } from './motion.ts';

const { sin, cos, PI } = Math;
const round = (n: number) => Math.round(n * 10000) / 10000;
const move = (x: number, y: number) => `translate(${round(x)} ${round(y)})`;
const handle = { x: 0.83, y: 0.455 };

// The deepest eyelid is the surprise eye (0.327 radii). Reserve space for
// both the tilted banana tip and a clear strip of face below the eyelids.
function mouthY(p: Pose) {
  const floor = -0.16 + 0.328 * Math.max(p.l, p.r);
  return p.gy + Math.max(0.38 + 0.092 * p.voice, floor + 0.19 + 0.095 * p.voice);
}

// Each curl reaches four units past the midline. The yellow silhouette
// stays connected as the two sides lift and the lower notch opens.
const whisker = `
  <path fill="#ffda3f" d="M-4-1 C1-15 16-18 28-7 C40 4 54 4 58-6 Q59-10 56-11 Q53-12 54-14 C65-17 66 1 53 10 C36 23 10 22-4 5Z"/>
  <path fill="#9d5727" d="M58-6 Q59-10 56-11 Q53-12 54-14 C58-15 61-12 62-9Z"/>
  <g fill="#c37625"><circle cx="38" cy="10" r="1.6"/><circle cx="43" cy="8" r="1.05"/></g>`;

// The origin is the tip of the banana stem. Handle coordinates, peel and
// flared bell share the same rigid transform, in hundredths of a head radius.
const horn = `
  <path data-horn-handle fill="#67372c" d="M77 19L92 17L94 56Q94 62 88 62H82Q77 62 77 56Z"/>
  <path fill="#f49b35" d="M77 25L93 24V34H77Z"/>
  <path fill="#874626" d="M0-3Q0-7 5-7L20-3L18 9L3 5Q0 5 0 2Z"/>
  <path fill="#ffb12b" d="M12-5Q15-7 19-5C48 9 83-9 109-51L142 12C109 41 45 38 13 9Q9 5 12-5Z"/>
  <path fill="#ffda44" d="M14-5Q16-7 20-5C52 5 81-9 109-51L133-4C95 29 42 29 13 6Z"/>
  <path fill="#fff299" d="M25 0C56 6 84-11 103-33C88-6 56 15 25 3Q23 2 25 0Z"/>
  <path fill="#e78c22" d="M12-5L17-6Q21 2 17 12L12 9Q9 4 12-5Z"/>
  <g transform="translate(125 -19) rotate(-26)">
    <ellipse rx="20" ry="38" fill="#e78a21"/>
    <ellipse cx="3" rx="19" ry="38" fill="#ffe46a"/>
    <ellipse cx="4" rx="13" ry="30.5" fill="#874231"/>
    <ellipse cx="2" rx="10.5" ry="24.5" fill="#482638"/>
    <path fill="#f69337" d="M-8-9H0Q7-8 6 0Q6 9 0 9H-8Q-10 0-8-9Z"/>
    <ellipse fill="#ffdc51" rx="4.6" ry="8.8"/>
  </g>
  <g fill="#ae671f"><circle cx="51" cy="15" r="1.9"/><circle cx="59" cy="18" r="1.45"/><circle cx="60" cy="11" r="1.1"/></g>
  <g data-rays="" fill="none" stroke="var(--monkee-rays,#ffbd39)" stroke-linecap="round">
    <path/><path/><path/>
  </g>`;

export function hornPose(p: Pose) {
  const up = p.raise;
  const mouthX = 0.012 + p.gx * 0.55;
  const x = (1 - up) * 0.605 + up * mouthX;
  const y = (1 - up) * (0.916 + 0.028 * p.breath) +
    up * (mouthY(p) + (0.204 + 0.018 * p.pitch) * p.sticker);
  const scale = 0.64 + 0.32 * up;
  const degrees = -33 * (1 - up) + up * (3 - p.pitch * 5 - p.voice * 2);
  const theta = degrees * PI / 180;
  const target = {
    x: x + scale * (handle.x * cos(theta) - handle.y * sin(theta)),
    y: y + scale * (handle.y * cos(theta) + handle.x * sin(theta)),
  };
  return { target, scale, degrees };
}

type Placement = ReturnType<typeof hornPose>;

export function makeProps(body: SVGGElement) {
  body.insertAdjacentHTML('beforeend', `
    <g data-mustache="" display="none"><g>${whisker}</g><g>${whisker}</g></g>
    <g data-megaphone="" display="none">${horn}</g>
    <path data-grip="" display="none" fill="none" stroke-width=".19" stroke-linecap="round"/>`);
  const hair = body.querySelector<SVGGElement>('[data-mustache]')!;
  const prop = body.querySelector<SVGGElement>('[data-megaphone]')!;
  const grip = body.querySelector<SVGPathElement>('[data-grip]')!;
  const rays = prop.querySelector<SVGGElement>('[data-rays]')!;
  grip.setAttribute('stroke', body.querySelector('[data-tail]')!.getAttribute('stroke')!);
  function show(node: SVGElement, visible: boolean) {
    const display = visible ? 'inline' : 'none';
    if (node.getAttribute('display') !== display) node.setAttribute('display', display);
  }
  function paint(p: Pose, placement: Placement | undefined, tail: { tip: Point; d: string }) {
    show(hair, p.sticker > 0);
    if (p.sticker) {
      const s = 0.0083 * (p.sticker + 0.18 * sin(PI * p.sticker));
      const lift = p.voice;
      hair.setAttribute('transform', move(0.55 * p.gx, mouthY(p)) + ` scale(${round(s)})`);
      for (let i = 0; i < 2; i++) {
        const side = 2 * i - 1;
        const tilt = (side * p.pitch * 1.5 - 7.5) * lift;
        hair.children[i].setAttribute('transform',
          `scale(${side} 1) translate(${round(2.2 * lift)} 0) rotate(${round(tilt)}) scale(${round(1 - .07 * lift)} ${round(1 + .12 * lift)})`);
      }
    }
    show(prop, !!placement);
    show(grip, !!placement);
    if (!placement) return;
    const { target, scale, degrees } = placement;
    const s = scale * p.carry;
    prop.setAttribute('transform', move(tail.tip.x, tail.tip.y) +
      ` rotate(${round(degrees)}) scale(${round(s * .01)}) translate(${-handle.x * 100} ${-handle.y * 100})`);
    // The last cubic wraps over the grip. Its start is the preceding end knot.
    const last = tail.d.lastIndexOf('C');
    const end = tail.d.slice(0, last).split(/[C ]/).slice(-2);
    grip.setAttribute('d', 'M' + end.join(' ') + tail.d.slice(last));
    const atMouth = p.raise > .985 && p.carry === 1 &&
      Math.hypot(tail.tip.x - target.x, tail.tip.y - target.y) < .025;
    const speaking = atMouth && p.voice > .035;
    show(rays, speaking);
    if (!speaking) return;
    const energy = p.voice;
    const spread = 0.32 + 0.20 * energy;
    const aim = -0.26 - p.pitch * 0.13;
    rays.setAttribute('stroke-width', String(round(4 + 2.7 * energy)));
    for (let i = 0; i < 3; i++) {
      const side = i - 1;
      const angle = aim + side * spread;
      const x = 131 + 31 * cos(angle), y = -19 + 29 * sin(angle) + 7 * side;
      const length = (i === 1 ? 1 : .67) * (9 + (p.calling ? 37 : 29) * energy);
      rays.children[i].setAttribute('d',
        `M${round(x)} ${round(y)}l${round(length * cos(angle))} ${round(length * sin(angle))}`);
    }
  }
  return paint;
}
