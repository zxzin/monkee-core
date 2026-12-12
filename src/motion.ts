import { createMonkeePerformer, type Temperament } from './base/performer.ts';
import type { Expression, Side } from './eyes.ts';
import { phrase } from './voice.ts';

export const states = [
  'idle',
  'listening',
  'thinking',
  'speaking',
  'working',
  'success',
  'error',
  'sleeping',
] as const;
export type State = (typeof states)[number];
export const actions = [
  'emphasize',
  'wink',
  'wave',
  'jump',
  'nod',
  'pet',
  'tap',
  'ear',
  'wake',
  'tug',
  'hat',
  'dizzy',
] as const;
export type Action = (typeof actions)[number];
export type Point = { x: number; y: number };
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const { PI, sin, cos, exp, abs } = Math;
const duration: Record<Action, number> = {
  emphasize: 1.76,
  wink: 0.58,
  wave: 1.45,
  jump: 0.94,
  nod: 0.76,
  pet: 1.05,
  tap: 0.68,
  ear: 0.78,
  wake: 0.95,
  tug: 0.8,
  hat: 0.76,
  dizzy: 1.68,
};
const ramp = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const bell = (t: number) => sin(PI * clamp(t));
const blinkAt = (t: number) => ramp(t / 0.055) * (1 - ramp((t - 0.078) / 0.102));
const damp = (t: number, f: number, k: number) => (t < 0 ? 0 : sin(f * t) * exp(-k * t));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export type Cues = {
  state: State;
  expression: Expression;
  pointer?: Point;
  drag?: Point;
  pressing: boolean;
  level?: number;
  pitch?: number;
  mustache?: boolean;
  megaphone?: boolean;
  occupied?: boolean;
  reduced: boolean;
  preview: boolean;
};
export function createMotion(temperament: Temperament, seed: number) {
  const actor = createMonkeePerformer({ temperament, seed });
  let time = 0,
    entered = 0,
    mode: State | undefined,
    action: Action | undefined,
    at = 0,
    side: Side = 1;
  let blink = -1,
    blinks = 0,
    warmth = 0,
    away = true;
  let nextBlink = 2.05 + 1.3 * abs(sin(seed * 12.87)),
    notice = 0;
  let earL = 0,
    earR = 0,
    hat = 0,
    hatAngle = 0,
    previousY = 0,
    prevAngle = 0;
  let body = {
    dx: 0,
    dy: 0,
    angle: 0,
    squash: 0,
    reach: 0,
    lift: 0,
    curl: 0,
    tx: 1.4,
    ty: 0.5,
    gx: 0,
    gy: 0,
  };
  const phase = seed * 1.37;
  let physical = false;
  let sticker = 0, carry = 0, raise = 0, voice = 0, pitch = 0;
  function play(name: Action, direction: Side = 1, isRelease = false) {
    physical = isRelease;
    at = time;
    action = name;
    side = direction;
  }
  function resetInput() {
    actor.reset();
    action = undefined;
    away = true;
  }
  function step(dt: number, c: Cues, snap = false) {
    const fixed = c.reduced || c.preview;
    if (!fixed) time += dt;
    if (mode !== c.state) {
      entered = time;
      mode = c.state;
    }
    const t = fixed ? 0 : time,
      age = fixed ? 1.12 : t - entered;
    const elapsed = t - at;
    if (action && elapsed >= duration[action]) action = undefined;
    const isSleep = mode === 'sleeping';
    const pointer = !fixed && !isSleep ? c.pointer : undefined;
    if (pointer && away) notice = t;
    away = !pointer;
    const p = actor.step(t * 1000, pointer);
    const follow = !!pointer;
    let gx = follow ? p.gaze.x : 0,
      gy = follow ? p.gaze.y : 0;
    let dx = follow ? p.x : 0,
      dy = follow ? p.y : 0,
      angle = follow ? p.angle : 0;
    let ear = follow ? p.ear : 0,
      split = 0,
      hatLift = follow ? p.hat : 0;
    let reach = 0,
      tx = 1.45,
      ty = 0.46,
      lift = 0,
      curl = 0,
      squash = 0,
      l = 1,
      r = 1;
    let face: Exclude<Expression, 'auto'> = 'neutral',
      flip = false;
    let accent = 'none',
      amount = 0,
      accentSide: Side = 1;
    const breath = fixed ? 0 : sin(t * 2.45 + phase);
    const calling = action === 'emphasize' && !fixed;
    const speaking = mode === 'speaking' || calling;
    const line = speaking ? phrase(calling ? elapsed : age, calling) : { level: 0, pitch: 0 };
    const pulse = speaking ? clamp(c.level ?? line.level) : 0;
    // Long-lived states define a resting pose plus a changing rhythm. They
    // never enqueue actions, so a new state can interrupt at any time.
    switch (mode) {
      case 'idle': {
        if (!follow && !fixed) {
          const cycle = (t + phase * 0.3) % 7.9;
          const glance = ramp((cycle - 3.1) / 0.14) * (1 - ramp((cycle - 4.07) / 0.2));
          const dir = Math.floor((t + phase * 0.3) / 7.9) % 2 ? -1 : 1;
          gx = 0.115 * glance * dir;
          gy = -0.05 * glance;
          angle = 1.15 * sin(t * 1.65 + phase) + dir * glance * 3.5;
          split = 0.088 * damp(cycle - 3.15, 22, 5);
          lift = 0.14 * sin(t * 2.7 + phase) + glance * 0.18;
          curl = 0.16 * cos(t * 2.8 + phase);
        } else if (follow) {
          lift = 0.24 * bell((t - notice) / 0.66) + 0.28 * Math.max(0, -gy * 5);
          split = 0.048 * damp(t - notice, 24, 4);
          if (p.intent === 'recoil') {
            face = 'surprise';
            accent = 'alert';
            amount = 0.9;
            lift = 0.68;
          }
          if (p.intent === 'relax' && !c.pressing) {
            angle *= 0.55;
            gy *= 0.73;
          }
        }
        break;
      }
      case 'listening': {
        angle += -9 + 1.45 * breath;
        dx -= 0.066;
        dy -= 0.033;
        split = -0.111 - 0.045 * sin(age * 5.6);
        reach = 0.35;
        tx = 1.54;
        ty = 0.27;
        lift = 0.32;
        if (!follow) {
          gx = -0.09;
          gy = -0.055;
        }
        l = 1.06;
        r = 0.87;
        accent = 'listen';
        amount = 1;
        accentSide = -1;
        break;
      }
      case 'thinking': {
        const shift = fixed ? 1 : Math.tanh(3 * cos(age * 2.08));
        gx = 0.165 * shift;
        gy = -0.13;
        angle = 7.5 * shift;
        face = 'suspect';
        flip = shift < 0;
        reach = 0.98;
        tx = 1.032;
        ty = 0.48 + 0.068 * sin(age * 5.4);
        curl = 0.95;
        accent = 'dots';
        amount = 1;
        break;
      }
      case 'speaking': {
        const beat = clamp(pulse);
        squash = 0.062 * (beat - 0.45);
        dy = -beat * 0.083;
        angle += sin(age * 5.5) * 3.5;
        split = -0.055 * beat;
        lift = beat * 0.65;
        reach = 0.26;
        curl = 0.4 * beat;
        l = 1 + 0.15 * beat;
        r = 1 - 0.29 * beat;
        accent = 'voice';
        amount = beat;
        break;
      }
      case 'working': {
        const scan = Math.tanh(2.1 * sin(age * 4.25 + 0.41));
        gx = scan * 0.156;
        gy = 0.093;
        angle = scan * 3.6;
        dy = 0.045;
        face = 'focus';
        reach = 0.9;
        tx = 1.42 + 0.17 * scan;
        ty = 0.21 + abs(sin(age * 7.6)) * 0.29;
        curl = -0.22;
        split = 0.038 * scan;
        accent = 'work';
        amount = 1;
        break;
      }
      case 'success': {
        face = 'smile';
        dy = -0.055;
        angle = -6;
        reach = 0.98;
        tx = 1.62;
        ty = -0.64 + 0.092 * sin(t * 5.6);
        curl = 0.49;
        ear = -0.061;
        accent = 'spark';
        amount = 1;
        if (!fixed) {
          dy -= 0.24 * bell((age - 0.08) / 0.45);
          squash += 0.074 * damp(age, 15, 3.4);
        }
        break;
      }
      case 'error': {
        face = 'sad';
        angle = 6;
        dy = 0.067;
        ear = 0.128;
        gx *= 0.48;
        gy = 0.058;
        lift = -0.225;
        curl = 0.48;
        squash = 0.028;
        if (!fixed) {
          dx += 0.22 * damp(age, 29, 4.6);
          angle += 14 * damp(age, 27, 4.5);
        }
        break;
      }
      case 'sleeping': {
        const breathe = fixed ? 0 : sin(age * 1.85);
        face = 'sleep';
        angle = 12 + 1.8 * breathe;
        dy = 0.128 + 0.024 * breathe;
        ear = 0.104;
        curl = 0.81;
        lift = -0.13;
        squash = 0.077 + 0.017 * breathe;
        accent = 'sleep';
        amount = 1;
        break;
      }
    }
    if (c.expression !== 'auto') {
      face = c.expression;
      flip = false;
      gx *= 0.5;
      gy *= 0.5;
    }
    // One-shot reactions own only the joints they use. The live base continues.
    if (action && !fixed) {
      const u = elapsed / duration[action],
        env = ramp(u * 7) * (1 - ramp((u - 0.72) / 0.28));
      switch (action) {
        case 'emphasize':
          angle = -5 * env - 4 * pulse;
          dx = -0.035 * pulse;
          dy = 0.06 * bell(elapsed / 0.26) - 0.103 * pulse;
          squash = 0.06 * (env - 1.6 * pulse);
          hatLift -= 0.084 * pulse;
          split = 0.05 * pulse;
          if (c.expression === 'auto') face = elapsed < 0.22 ? 'focus' : pulse > 0.78 ? 'surprise' : 'neutral';
          accent = 'none';
          break;
        case 'wave':
          reach = env;
          tx = 1.62 + 0.17 * sin(u * PI * 6);
          ty = -0.55 + 0.15 * cos(u * PI * 6);
          curl = -0.66 * sin(PI * 6 * u);
          angle -= 9 * env;
          split -= 0.042 * env;
          gx *= 0.48;
          gy *= 0.48;
          if (u > 0.19 && u < 0.79) face = 'smile';
          accent = 'wave';
          amount = env;
          break;
        case 'jump': {
          const flight = clamp((elapsed - 0.145) / 0.456);
          dy += 0.055 * bell(elapsed / 0.145) - 1.32 * flight * (1 - flight);
          squash +=
            0.108 * bell(elapsed / 0.145) - 0.062 * bell(flight) + 0.164 * damp(elapsed - 0.601, 23, 9);
          angle += 9 * sin(2 * PI * flight);
          lift = 0.74 * bell(flight);
          curl = 0.48 * env;
          hatLift -= 0.107 * bell((elapsed - 0.235) / 0.496);
          if (u < 0.14 || (elapsed > 0.59 && elapsed < 0.72)) face = 'squeeze';
          else if (elapsed <= 0.59) face = 'smile';
          break;
        }
        case 'nod':
          dy += 0.12 * bell(u * 2.3) + 0.073 * bell((u - 0.434) * 2.3);
          angle += env * 4;
          gy += 0.081 * env;
          squash += 0.043 * env;
          break;
        case 'wink':
        case 'ear': {
          if (u < 0.68) {
            face = 'wink';
            flip = side < 0;
          }
          angle += side * env * 10;
          split += side * 0.29 * damp(elapsed, 22, 4.7);
          curl += env * 0.62;
          lift += env * 0.35;
          ear += 0.04 * env;
          accent = 'wink';
          accentSide = side;
          amount = env;
          break;
        }
        case 'hat':
          hatLift -= 0.25 * bell(u * 1.62);
          angle += 7 * env;
          gy = -0.118 * env;
          if (u < 0.46) face = 'surprise';
          break;
        case 'pet':
          if (u < 0.88) face = 'smile';
          angle += 4 * env;
          ear += 0.063 * env;
          lift = 0.56 * env;
          accent = 'love';
          amount = env;
          break;
        case 'tap':
        case 'wake':
          squash += 0.132 * damp(elapsed, 21, 6);
          dy += 0.119 * damp(elapsed, 17, 5.9);
          angle += side * 12 * damp(elapsed, 15, 4.9);
          lift = 0.55 * env;
          if (u < 0.19) face = 'squeeze';
          else if (u < 0.76) face = action === 'tap' ? 'smile' : 'surprise';
          break;
        case 'dizzy':
          face = 'dizzy';
          gx = gy = 0;
          angle = 14 * sin(elapsed * 12) * env;
          dx = 0.097 * cos(elapsed * 12) * env;
          lift = 0.58 * env;
          split = 0.1 * sin(elapsed * 15);
          break;
        case 'tug':
          const release = physical ? elapsed : elapsed - 0.346;
          if (!physical) {
            reach = ramp(u * 2.65) * (1 - ramp((u - 0.43) * 7));
            tx = 1.92;
            ty = 0.9;
            curl = -0.45 * env;
            lift = -0.81 * damp(release, 21, 6);
            angle += 7 * reach;
            gx = 0.165;
            gy = 0.092;
          }
          angle += -side * 18 * damp(release, 18, 5.2);
          split += 0.17 * damp(release, 22, 4);
          if (release < 0) face = 'surprise';
          else if (release < 0.34) face = 'squeeze';
          break;
      }
    }
    if (face === 'dizzy' && !fixed) {
      gx += 0.039 * cos(t * 13);
      gy += 0.033 * sin(t * 13);
    }
    if (c.pressing && !fixed) {
      face = 'smile';
      angle = clamp((pointer?.x ?? 0) * 12, -13, 13);
      dy = 0.064;
      gx *= 0.48;
      gy *= 0.58;
      lift = 0.53 + 0.18 * sin(t * 10);
      curl = 0.5;
      ear = 0.07;
      accent = 'love';
      amount = 1;
    }
    if (c.drag && !fixed) {
      const sign = Math.sign(c.drag.x) || 1;
      gx = 0.195 * sign;
      gy = clamp(c.drag.y * 0.13, -0.1, 0.135);
      dx = clamp(c.drag.x * 0.06, -0.115, 0.115);
      angle = sign * 8;
      face = 'surprise';
      accent = 'none';
      amount = 0;
    }
    // The lids lead. Cheeks and ears rise a beat later, following the final
    // expression so holding and then releasing a pet stays one continuous smile.
    const smiling = face === 'smile';
    warmth = fixed || snap ? Number(smiling) : clamp(warmth + dt * (smiling ? 4 : -6));
    const blush = ramp((warmth - 0.24) / 0.76);
    gx *= 1 - 0.5 * blush;
    gy = lerp(gy, 0.4 * gy - 0.022, blush);
    ear -= 0.046 * blush;
    if (fixed) {
      dx *= 0.45;
      dy *= 0.58;
      angle *= 0.72;
    }
    const move = (a: number, b: number, rate: number) =>
      snap || fixed ? b : lerp(a, b, 1 - exp(-dt * rate));
    // All props use the actor clock. A held accessory survives a one-shot call.
    const travel = (v: number, on: boolean, seconds: number) =>
      fixed || snap ? Number(on) : clamp(v + (on ? dt : -dt) / seconds);
    const holding = !c.occupied && (!!c.megaphone || (calling && elapsed < 1.58));
    sticker = travel(sticker, !!c.mustache, 0.17);
    carry = c.occupied ? 0 : travel(carry, holding, 0.2);
    raise = travel(raise, holding && !c.drag &&
      (calling ? elapsed < 1.4 || mode === 'speaking' : mode === 'speaking'), 0.31);
    const strength = calling ? clamp(1.22 * pulse) : pulse;
    voice = move(voice, strength, strength > voice ? 44 : 26);
    if (voice < 0.002) voice = 0;
    pitch = move(pitch, speaking ? c.pitch ?? line.pitch : 0, 19);
    if (carry && accent === 'voice') accent = 'none';
    const target = { dx, dy, angle, squash, reach, lift, curl, tx, ty, gx, gy };
    for (const f of Object.keys(body) as (keyof typeof body)[]) {
      const rate =
        f === 'gy' || f === 'gx' ? 41 : f === 'squash' ? 42 : f === 'angle' ? 16 : f === 'dy' ? 32 : 20;
      body[f] = move(body[f], target[f], rate);
    }
    const vertical = fixed || snap ? 0 : clamp((body.dy - previousY) / Math.max(dt, 0.008), -2, 2);
    const turn = fixed || snap ? 0 : clamp((body.angle - prevAngle) / Math.max(dt, 0.008), -130, 130);
    earL = move(earL, ear - split - vertical * 0.072 + turn * 0.00094, 21);
    earR = move(earR, ear + split - vertical * 0.072 - turn * 0.00094, 24);
    hat = move(hat, hatLift - Math.max(0, vertical) * 0.077, 21);
    hatAngle = move(hatAngle, -turn * 0.052, 15);
    previousY = body.dy;
    prevAngle = body.angle;
    // Blink intervals are seeded and vary with attention. One eyelid follows
    // the other by 12 ms. Avoid a mechanical blink over a deliberate gesture.
    const canBlink =
      !fixed && !c.drag && !c.pressing && (face === 'neutral' || face === 'focus' || face === 'suspect');
    if (!canBlink) {
      blink = -1;
      nextBlink = Math.max(nextBlink, t + 0.22);
    } else if (t >= nextBlink) {
      blink = t;
      blinks++;
      nextBlink = t + 2.35 + 2.55 * abs(sin(phase + blinks * 8.9));
      if (blinks % 4 === 2) nextBlink = t + 0.275;
    }
    return {
      ...body,
      earL,
      earR,
      hat,
      hatAngle,
      face,
      sticker: ramp(sticker),
      carry: ramp(carry),
      raise: ramp(raise),
      voice,
      pitch,
      calling,
      blush,
      flip,
      l,
      r,
      accent,
      amount,
      accentSide,
      breath,
      blinkL: canBlink ? blinkAt(t - blink) : 0,
      blinkR: canBlink ? blinkAt(t - blink - 0.012) : 0,
      t: fixed ? 0.25 : t,
      action: fixed ? undefined : action,
      intent: isSleep ? 'sleeping' : p.intent,
    };
  }
  return {
    step,
    play,
    resetInput,
    stopAction: () => {
      action = undefined;
    },
  };
}
export type Pose = ReturnType<ReturnType<typeof createMotion>['step']>;
