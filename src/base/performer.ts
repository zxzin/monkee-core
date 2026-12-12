// All distances are in head radii and all timestamps are animation time in ms.
type Point = { x: number; y: number };
export type Temperament = 'curious' | 'careful' | 'playful';
const traits = {
  curious: { caution: .68, lean: 1, spring: 1 },
  careful: { caution: 1, lean: .55, spring: .77 },
  playful: { caution: .36, lean: 1.3, spring: 1.28 },
};

function initial() {
  return {
    time: -Infinity, startleAt: -Infinity, nearSince: Infinity,
    previousDistance: Infinity, fright: 0, visits: 0,
    x: 0, y: 0, angle: 0, ear: 0, hat: 0, gaze: { x: 0, y: 0 },
  };
}

export function createMonkeePerformer({ temperament, seed }: { temperament: Temperament; seed: number }) {
  const trait = traits[temperament];
  const phase = Number.isFinite(seed) ? seed * 1.794 : 0;
  let s = initial();
  function reset() { s = initial(); }

  function step(now: number, pointer?: Point) {
    if (now < s.time) reset();
    const elapsed = now - s.time;
    const dt = Math.min(100, Number.isFinite(elapsed) ? elapsed : 16);
    const ease = (v: number, target: number, ms: number) =>
      target + (v - target) * Math.exp(-dt * trait.spring / ms);
    const clock = now * .001 + phase;
    const aim = pointer && Number.isFinite(pointer.x) && Number.isFinite(pointer.y) ? pointer : undefined;
    let intent: 'idle' | 'curious' | 'recoil' | 'relax' = 'idle';

    // Rapid approaches startle Monkee less on each visit. Holding still nearby
    // lets the head lean into a pet, with the ears and cap following behind.
    if (now - s.startleAt > 8000) s.visits = 0;
    if (aim) {
      const d = Math.hypot(aim.x, aim.y);
      const closing = (s.previousDistance - d) * 1000 / Math.max(1, elapsed);
      if (elapsed <= 180 && Number.isFinite(s.previousDistance) && s.previousDistance > 1.45 &&
          d <= 1.45 && closing > 5 && now - s.startleAt > 570) {
        s.fright = trait.caution / (1 + .85 * s.visits++);
        s.startleAt = now;
      }
      s.nearSince = d <= 1.18 && Math.abs(closing) < 3 ? Math.min(s.nearSince, now) : Infinity;
      s.previousDistance = d;
      intent = now - s.startleAt < 390 ? 'recoil' : now - s.nearSince > 480 ? 'relax' : 'curious';
    } else {
      s.previousDistance = s.nearSince = Infinity;
    }
    const dir = Math.max(-1, Math.min(1, aim?.x ?? 0));
    const push = intent === 'recoil' ? s.fright * Math.sin((now - s.startleAt) * Math.PI / 390) : 0;
    const relax = intent === 'relax';
    const tilt = relax ? 1.65 : 1;
    const previousY = s.y;
    s.x = ease(s.x, dir * (.106 * trait.lean * tilt - push * .38), push ? 53 : 138);
    s.y = ease(s.y, push * .157 + (relax ? -.055 : 0) + .016 * Math.sin(clock * 2.8), 95);
    s.angle = ease(s.angle, dir * (6.5 * tilt * trait.lean - 23 * push) + Math.sin(clock * 2.2) * .72, push ? 66 : 167);

    // Both eyes share a target in the rotated face's coordinate system.
    const a = s.angle * Math.PI / 180;
    const dx = aim ? aim.x - s.x : 0, dy = aim ? aim.y - s.y : 0;
    const x = dx * Math.cos(a) + dy * Math.sin(a), y = dy * Math.cos(a) - dx * Math.sin(a);
    const distance = Math.hypot(x, y, 1.12);
    s.gaze = { x: ease(s.gaze.x, .218 * x / distance, 71), y: ease(s.gaze.y, .128 * y / distance, 71) };
    const twitch = Math.max(-.09, Math.min(.09, (s.y - previousY) * 45 / Math.max(8, dt)));
    s.ear = ease(s.ear, -.1 * push + (relax ? .052 : 0) - twitch, 41);
    s.hat = ease(s.hat, -push * .185 - twitch * 2.4, 72);
    s.time = now;
    return { intent, gaze: s.gaze, x: s.x, y: s.y, angle: s.angle, ear: s.ear, hat: s.hat };
  }
  return { step, reset };
}
