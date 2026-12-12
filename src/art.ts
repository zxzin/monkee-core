import { avatarMarkup, type Hat } from './base/avatar.ts';
import { poseTail } from './base/tail.ts';
import { createTailSpring } from './tail-spring.ts';
import { createLid } from './eyes.ts';
import { hornPose, makeProps } from './props.ts';
import type { Pose, Point } from './motion.ts';
export { hats, type Hat } from './base/avatar.ts';
const select = <T extends Element = SVGGElement>(p: ParentNode, selector: string) =>
  p.querySelector<T>(selector)!;
const round = (x: number) => Math.round(x * 10000) / 10000;
const tr = (node: Element, s: string) => node.setAttribute('transform', s);
const pos = (x: number, y: number) => `translate(${round(x)} ${round(y)})`;
const fmt = (v: number) => String(round(v));
const times = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('');
const { sin, cos, PI } = Math;
const effects: Record<string, string> = {
  dots: times(3, (i) => `<circle cx="${0.95 + 0.246 * i}" cy="-1.38" r=".076"/>`),
  listen: times(
    2,
    (i) =>
      `<path d="M${-1.528 - i * 0.173} ${-0.44 - i * 0.095}q${-0.125 - i * 0.11} ${0.222 + i * 0.095} 0 ${0.444 + i * 0.19}" stroke="currentColor" fill="none" stroke-width=".062"/>`,
  ),
  voice: times(4, (i) => `<rect x="${1.48 + 0.137 * i}" width=".084" rx=".042" y="-.26" height=".52"/>`),
  spark: times(
    3,
    (i) => '<path d="M0-.193Q.029-.028.155 0Q.029.028 0 .193Q-.029.028-.155 0Q-.029-.028 0-.193"/>',
  ),
  love: times(
    2,
    () => '<path d="M0 .19C-.452-.088-.118-.301 0-.126C.118-.301.452-.088 0 .19" fill="#ff6685"/>',
  ),
  work: times(3, (i) => `<rect x="${1.34 + i * 0.179}" y="-.07" height=".095" width=".144" rx=".042"/>`),
  sleep:
    '<path d="M1.10-1.28h.22l-.22.24h.22m.01-.72h.29l-.29.30h.29" fill="none" stroke-width=".067" stroke="currentColor" stroke-linejoin="round"/>',
};
for (const k of ['wave', 'alert', 'wink']) {
  effects[k] = times(
    3,
    () => '<path d="M0 0l.145-.074" stroke="currentColor" fill="none" stroke-width=".055"/>',
  );
}
function accents(layer: SVGGElement) {
  let active = '';
  return (p: Pose) => {
    const { accent: name, t, amount: u } = p;
    if (name !== active) {
      layer.innerHTML = effects[name] || '';
      active = name;
    }
    if (!layer.childElementCount) return;
    tr(layer, 'scale(' + p.accentSide + ' 1)');
    // Listening pulses originate at the left ear.
    if (name === 'listen') tr(layer, 'scale(1 1)');
    layer.setAttribute('opacity', fmt(name === 'voice' ? 1 : u));
    for (let i = 0; i < layer.children.length; i++) {
      const item = layer.children[i],
        a = t * 5 - i * 1.34;
      switch (name) {
        case 'dots':
          tr(item, pos(0, -0.112 * Math.max(0, sin(a))));
          item.setAttribute('opacity', fmt(0.65 + 0.35 * sin(a)));
          break;
        case 'work':
        case 'listen':
          item.setAttribute('opacity', fmt(0.56 + 0.44 * sin(a)));
          break;
        case 'voice':
          tr(item, `translate(0 .03) scale(1 ${fmt(0.21 + 0.94 * u * (0.5 + 0.5 * sin(a * 2.5)))})`);
          break;
        case 'spark':
          tr(
            item,
            pos([-1.54, -1.25, 1.63][i], [-0.91, -1.24, -1.19][i]) +
              ' scale(' +
              fmt(0.88 + 0.36 * sin(a)) +
              ')',
          );
          break;
        case 'sleep':
          tr(item, pos(0, -0.11 * sin(t * 1.85)));
          break;
        case 'love':
          tr(
            item,
            pos(-1.13 - i * 0.4 + 0.044 * sin(a), -1.43 + i * 0.42 - 0.084 * sin(a)) +
              ` rotate(-16) scale(${fmt((1 - 0.32 * i) * (0.89 + 0.16 * sin(a)))})`,
          );
          break;
        default: {
          const angle = -1.15 + i * 0.59;
          const cx = name === 'wave' ? 1.46 : name === 'alert' ? 1.07 : 1.08;
          const cy = name === 'wave' ? -0.8 : name === 'alert' ? -1.05 : -0.91;
          tr(
            item,
            pos(cx + 0.27 * cos(angle), cy + 0.27 * sin(angle)) +
              ` rotate(${(angle * 180) / PI + 25}) scale(${fmt(u)})`,
          );
        }
      }
    }
  };
}

export function makeArt(root: HTMLElement, color: string, hat: Hat) {
  const template = document.createElement('template');
  template.innerHTML = avatarMarkup(color, hat);
  const svg = select<SVGSVGElement>(template.content, 'svg');
  svg.setAttribute('part', 'art');
  const body = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  body.setAttribute('data-body', '');
  body.append(...svg.childNodes);
  svg.append(body);
  const tail = select<SVGPathElement>(body, '[data-tail]');
  const pick = tail.cloneNode(false) as SVGPathElement;
  pick.removeAttribute('data-tail');
  pick.setAttribute('data-handle', '');
  pick.setAttribute('stroke', 'transparent');
  pick.setAttribute('stroke-width', '.37');
  tail.after(pick);
  const lids = [createLid(-1), createLid(1)];
  const eyes = select(body, '[data-eyes]');
  eyes.insertAdjacentHTML(
    'afterbegin',
    '<g data-blush="" display="none" style="fill:var(--monkee-blush,#ff9697)">' +
      '<ellipse transform="translate(-.573 0)"/><ellipse transform="translate(.573 0)"/></g>',
  );
  const cheeks = select(eyes, '[data-blush]');
  let lastBlush = 0;
  const strips = [...eyes.querySelectorAll('[data-eye-side]')].map((e) => {
    e.innerHTML = '<path/>';
    return select<SVGPathElement>(e, 'path');
  });
  const cap = body.querySelector('[data-hat]');
  const home = cap?.getAttribute('transform');
  const ears = [...body.querySelectorAll('[data-ear]')];
  ears.forEach((e, i) => {
    e.setAttribute('data-ear', i ? 'right' : 'left');
    e.insertAdjacentHTML('beforeend', '<circle r=".427" fill="transparent"/>');
  });
  const fx = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  fx.setAttribute('class', 'fx');
  fx.setAttribute('fill', 'currentColor');
  fx.setAttribute('stroke-linecap', 'round');
  svg.append(fx);
  const paintAccent = accents(fx);
  const paintProps = makeProps(body);
  const spring = createTailSpring();
  const hand = select<HTMLElement>(root, '.hand');
  root.querySelector('svg')?.remove();
  root.append(svg);
  const cy = cap ? -0.155 : 0.065;
  let span = 3.64;
  let heightRatio = 1;
  const fit = (width: number, height = width) => {
    heightRatio = height > 0 && width > 0 ? height / width : 1;
    span = width <= 86 ? (cap ? 3.16 : 3.02) : 3.64;
    svg.setAttribute('viewBox', [-span / 2, cy - span / 2, span, span].join(' '));
  };
  const local = (pt: Point) => {
    const rect = svg.getBoundingClientRect(),
      k = span / (Math.min(rect.width, rect.height) || 1);
    return {
      x: (pt.x - rect.left - rect.width / 2) * k,
      y: cy + (pt.y - rect.top - rect.height / 2) * k,
    };
  };
  function paint(p: Pose, dt: number, drag: Point | undefined, instant: boolean) {
    const sx = 1 + p.squash + 0.005 * p.breath,
      sy = 1 - p.squash + 0.014 * p.breath;
    const centerX = p.dx - p.carry * (0.09 + 0.14 * p.raise);
    tr(body, pos(centerX, p.dy) + ` rotate(${round(p.angle)}) scale(${round(sx)} ${round(sy)})`);
    tr(eyes, pos(p.gx, p.gy));
    if (lastBlush !== p.blush) {
      cheeks.setAttribute('display', p.blush ? 'inline' : 'none');
      if (p.blush) {
        tr(cheeks, pos(0, 0.092 - 0.04 * p.blush));
        for (const cheek of cheeks.children) {
          cheek.setAttribute('rx', fmt(0.098 * p.blush));
          cheek.setAttribute('ry', fmt(0.047 * p.blush));
        }
      }
      lastBlush = p.blush;
    }
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      tr(
        ears[i],
        pos(side * (1.01 - 0.064 * Math.abs(i ? p.earR : p.earL)), -0.27 + (i ? p.earR : p.earL)),
      );
      const lid = strips[i],
        d = lids[i](p.face, dt, i ? p.blinkR : p.blinkL, p.flip, instant);
      if (lid.getAttribute('d') !== d) lid.setAttribute('d', d);
      tr(lid, pos(side * 0.29, -0.16) + ' scale(1 ' + fmt(i ? p.r : p.l) + ')');
    }
    if (cap) tr(cap, pos(0, p.hat) + ' rotate(' + fmt(p.hatAngle) + ' 0 -.78) ' + home);
    const prop = p.carry ? hornPose(p) : undefined;
    const hold = (base: number, held: number) => base + (held - base) * p.carry;
    const base = poseTail({
      side: 1,
      reach: hold(p.reach, 1),
      lift: hold(p.lift, 0.34),
      curl: hold(p.curl, 0.61),
      target: prop
        ? { x: hold(p.tx, prop.target.x), y: hold(p.ty, prop.target.y) }
        : { x: p.tx, y: p.ty },
    });
    const a = (p.angle * PI) / 180,
      x = (drag?.x ?? 0) - centerX,
      y = (drag?.y ?? 0) - p.dy;
    const grip = drag
      ? { x: (x * cos(a) + y * sin(a)) / sx, y: (y * cos(a) - x * sin(a)) / sy }
      : undefined;
    const result = spring.step(dt, base, grip);
    tail.setAttribute('d', result.d);
    pick.setAttribute('d', result.d);
    paintProps(p, prop, result);
    // Translate a slotted HTML node by the projected tip, leaving text upright.
    // CSS percentages keep the grip accurate at arbitrary host dimensions.
    if (!hand.hidden) {
      const tipX = result.tip.x * sx,
        tipY = result.tip.y * sy;
      const px = centerX + tipX * cos(a) - tipY * sin(a),
        py = p.dy + tipX * sin(a) + tipY * cos(a);
      const u = ((100 * px) / span) * Math.min(1, heightRatio),
        v = ((100 * (py - cy)) / span) * Math.min(1, 1 / heightRatio);
      hand.style.left = round(50 + u) + '%';
      hand.style.top = round(50 + v) + '%';
    }
    paintAccent(p);
  }
  return { svg, paint, local, fit, reset: spring.reset };
}
