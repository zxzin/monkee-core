import { createMotion, clamp, states, actions, type State, type Action, type Point } from './motion.ts';
import { expressions, type Expression, type Side } from './eyes.ts';
import { makeArt, hats, type Hat } from './art.ts';
import type { Temperament } from './base/performer.ts';

const finite = Number.isFinite;
const option = <T extends string>(value: string | null, list: readonly T[], fallback: T): T =>
  value !== null && list.includes(value as T) ? (value as T) : fallback;
const style = `
  :host{display:inline-block;vertical-align:middle;width:var(--monkee-size,180px);aspect-ratio:1;line-height:0;outline-offset:5px;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
  :host([hidden]){display:none}
  .wrap{display:block;position:relative;width:100%;height:100%}
  .hand{position:absolute;width:max-content;display:grid;place-items:center;transform:translate(-50%,-50%);pointer-events:none;z-index:1;line-height:normal}
  .hand[hidden]{display:none}
  .hand slot{display:contents}
  svg{display:block;width:100%;height:100%;overflow:visible;touch-action:manipulation}
  [data-head],[data-hat],[data-ear]{cursor:pointer;touch-action:manipulation}
  [data-handle],[data-tail]{cursor:grab;touch-action:none}
  [data-eyes],.fx{pointer-events:none}
  [data-mustache],[data-rays],[data-grip]{pointer-events:none}
  [data-megaphone]{cursor:pointer;touch-action:manipulation}
  .fx{color:var(--monkee-accent,#ffcc42)}
  :host([static]) svg,:host([passive]) svg{pointer-events:none}
  :host([data-pulling]) svg,:host([data-pulling]) svg *{cursor:grabbing}
`;
// Only visible, non-static instances share a single frame callback. The set
// owns no disconnected characters, page listeners or timers after teardown.
const live = new Set<(now: number) => void>();
let pending = 0;
function tick(now: number) {
  pending = 0;
  for (const run of live) run(now);
  if (live.size && !pending) pending = requestAnimationFrame(tick);
}
function schedule(run: (now: number) => void, on: boolean) {
  if (on) live.add(run);
  else live.delete(run);
  if (!live.size && pending) {
    cancelAnimationFrame(pending);
    pending = 0;
  }
  if (live.size && !pending) pending = requestAnimationFrame(tick);
}
let serial = 0;
class MonkeeCharacter extends HTMLElement {
  static observedAttributes = [
    'state',
    'expression',
    'size',
    'color',
    'hat',
    'mustache',
    'megaphone',
    'follow',
    'temperament',
    'seed',
    'paused',
    'static',
    'passive',
    'speed',
  ];
  static states = Object.freeze(states);
  static expressions = Object.freeze(expressions);
  static actions = Object.freeze(actions);
  #root = this.attachShadow({ mode: 'open' });
  #frame = document.createElement('span');
  #serial = ++serial;
  #taps = 0;
  #lastTap = -Infinity;
  #motion = createMotion('curious', this.#serial);
  #art?: ReturnType<typeof makeArt>;
  #controller?: AbortController;
  #io?: IntersectionObserver;
  #ro?: ResizeObserver;
  #reduce = matchMedia('(prefers-reduced-motion: reduce)');
  #last = 0;
  #level?: number;
  #pitch?: number;
  #looking?: Point;
  #near?: Point;
  #until = 0;
  #visible = true;
  #press?: { id: number; part: string; start: number; side: Side; point: Point; pet: boolean };
  #drag?: Point;
  #width = 180;
  #handlePage = false;
  #autoTab = false;
  #autoRole = false;
  get state() {
    return option(this.getAttribute('state'), states, 'idle' as State);
  }
  set state(v: State) {
    this.setAttribute('state', v);
  }
  get expression() {
    return option(this.getAttribute('expression'), expressions, 'auto' as Expression);
  }
  set expression(v: Expression) {
    this.setAttribute('expression', v);
  }
  get hat() {
    return option(this.getAttribute('hat'), hats, 'cap' as Hat);
  }
  set hat(v: Hat) {
    this.setAttribute('hat', v);
  }
  get mustache() {
    return this.hasAttribute('mustache');
  }
  set mustache(value: boolean) {
    this.toggleAttribute('mustache', value);
  }
  get megaphone() {
    return this.hasAttribute('megaphone');
  }
  set megaphone(value: boolean) {
    this.toggleAttribute('megaphone', value);
  }
  get color() {
    const v = this.getAttribute('color') || '';
    return /^#[0-9a-f]{6}$/i.test(v) ? v : '#42d9bc';
  }
  set color(v: string) {
    this.setAttribute('color', v);
  }
  get size() {
    const n = Number(this.getAttribute('size'));
    return n > 0 && finite(n) ? clamp(n, 12, 2048) : 180;
  }
  set size(v: number) {
    this.setAttribute('size', String(v));
  }
  get paused() {
    return this.hasAttribute('paused');
  }
  get follow() {
    return option(this.getAttribute('follow'), ['local', 'page', 'none'] as const, 'local');
  }
  set follow(v: 'local' | 'page' | 'none') {
    this.setAttribute('follow', v);
  }
  get temperament() {
    return option(
      this.getAttribute('temperament'),
      ['careful', 'curious', 'playful'] as const,
      'curious' as Temperament,
    );
  }
  set temperament(v: Temperament) {
    this.setAttribute('temperament', v);
  }
  get #static() {
    return this.hasAttribute('static');
  }
  get #passive() {
    return this.hasAttribute('passive') || this.#static;
  }
  get #fixed() {
    return this.#static || this.#reduce.matches;
  }
  #react(type: string, side?: Side) {
    this.dispatchEvent(
      new CustomEvent('monkee-react', {
        detail: { type, side, state: this.state },
        bubbles: true,
        composed: true,
      }),
    );
  }
  play(name: Action, side: Side = 1) {
    if (!actions.includes(name) || this.paused || this.#fixed) return false;
    this.#motion.play(name, side === -1 ? -1 : 1);
    this.#react(name, side);
    return true;
  }
  lookAt(x: number | null, y?: number) {
    this.#looking = x !== null && finite(x) && finite(y) ? { x, y: y! } : undefined;
    if (!this.#looking) this.#near = undefined;
  }
  setLevel(value: number | null) {
    this.#level = value !== null && finite(value) ? clamp(value) : undefined;
    if (this.#controller && this.#fixed) this.#paint(0, true);
  }
  setPitch(value: number | null) {
    this.#pitch = value !== null && finite(value) ? clamp(value, -1, 1) : undefined;
    if (this.#controller && this.#fixed) this.#paint(0, true);
  }
  stopAction() {
    this.#motion.stopAction();
  }
  pause() {
    this.toggleAttribute('paused', true);
  }
  resume() {
    this.toggleAttribute('paused', false);
  }
  #newMotion() {
    const raw = this.getAttribute('seed');
    this.#motion = createMotion(this.temperament, raw !== null && finite(+raw) ? +raw : this.#serial);
  }
  #build() {
    this.#art = makeArt(this.#frame, this.color, this.hat);
    this.#width = this.getBoundingClientRect().width || this.size;
    this.#art.fit(this.#width, this.getBoundingClientRect().height);
  }
  #attributes() {
    if (this.hasAttribute('size')) this.style.setProperty('--monkee-size', this.size + 'px');
    else this.style.removeProperty('--monkee-size');
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', 'Monkee');
    }
    if (!this.hasAttribute('role') || this.#autoRole) {
      this.setAttribute('role', this.#passive ? 'img' : 'button');
      this.#autoRole = true;
    }
    if (this.#autoTab || !this.hasAttribute('tabindex')) {
      if (this.#passive) this.removeAttribute('tabindex');
      else this.tabIndex = 0;
      this.#autoTab = true;
    }
    const page = this.follow === 'page' && !this.#passive;
    if (page && !this.#handlePage)
      window.addEventListener('pointermove', this.#track, { passive: true });
    if (!page && this.#handlePage) window.removeEventListener('pointermove', this.#track);
    this.#handlePage = page;
  }
  #sync = () => {
    const active = this.isConnected && this.#visible && !document.hidden && !this.paused && !this.#fixed;
    schedule(this.#run, active);
    if (!active) {
      this.#last = 0;
      this.#cancel();
    }
  };
  #onPreference = () => {
    this.#sync();
    this.#paint(0, true);
  };
  #run = (now: number) => {
    const delta = this.#last ? now - this.#last : 16.67;
    // Establish the first timestamp before throttling small avatars to 30 fps.
    if (this.#last && delta < (this.#width < 100 ? 32 : 13)) return;
    this.#last = now;
    const speed = Number(this.getAttribute('speed') ?? 1);
    this.#paint(Math.min(delta, 58) * 0.001 * (finite(speed) ? clamp(speed, 0.2, 2) : 1));
  };
  #paint(dt: number, instant = false) {
    const art = this.#art;
    if (!art) return;
    const now = performance.now();
    if (this.#press?.part === 'face' && now - this.#press.start > 195 && !this.#press.pet) {
      this.#press.pet = true;
      this.#react('pet', this.#press.side);
    }
    const target = this.#looking ?? (now < this.#until ? this.#near : undefined);
    const pointer = target ? art.local(target) : undefined;
    const drag = this.#drag ? art.local(this.#drag) : undefined;
    const pose = this.#motion.step(
      dt,
      {
        state: this.state,
        expression: this.expression,
        pointer,
        drag,
        pressing: !!this.#press?.pet,
        level: this.#level,
        pitch: this.#pitch,
        mustache: this.mustache,
        megaphone: this.megaphone,
        occupied: !!this.querySelector('[slot="tail"]:not([hidden])'),
        reduced: this.#reduce.matches,
        preview: this.#static,
      },
      instant,
    );
    art.paint(pose, dt, drag, instant || this.#fixed);
  }
  #cancel = () => {
    const id = this.#press?.id;
    this.#press = undefined;
    this.#drag = undefined;
    this.#near = undefined;
    if (id !== undefined && this.hasPointerCapture(id)) this.releasePointerCapture(id);
    this.removeAttribute('data-pulling');
    this.#art?.reset();
  };
  #track = (e: PointerEvent) => {
    if (this.#passive || this.paused || this.#fixed || !this.#visible || document.hidden) return;
    const point = { x: e.clientX, y: e.clientY };
    if (this.#press?.id === e.pointerId) {
      this.#press.point = point;
      if (this.#press.part === 'tail') this.#drag = point;
    }
    if (this.follow === 'none' || (e.pointerType === 'touch' && !this.#press)) return;
    this.#near = point;
    this.#until = performance.now() + 1650;
  };
  #localTrack = (e: PointerEvent) => {
    if (this.follow !== 'page') this.#track(e);
  };
  #down = (e: PointerEvent) => {
    if (this.#press || this.#passive || this.paused || e.button !== 0 || !e.isPrimary || !this.#art)
      return;
    const hit = e.composedPath()[0] as Element;
    if (!hit.closest) return;
    if (hit.closest('[data-megaphone]')) {
      this.play('emphasize');
      return;
    }
    const ear = hit.closest('[data-ear]');
    const part = hit.closest('[data-handle],[data-tail]')
      ? 'tail'
      : ear
        ? 'ear'
        : hit.closest('[data-hat]')
          ? 'hat'
          : hit.closest('[data-head]')
            ? 'face'
            : '';
    if (!part) return;
    const point = { x: e.clientX, y: e.clientY },
      side = this.#art.local(point).x < 0 ? -1 : 1;
    if (this.state === 'sleeping') {
      this.state = 'idle';
      this.play('wake');
      return;
    }
    if (this.#fixed) {
      this.#react(part === 'face' ? 'tap' : part, side);
      return;
    }
    this.#press = { part, id: e.pointerId, start: performance.now(), point, side, pet: false };
    this.setPointerCapture(e.pointerId);
    if (part === 'tail') {
      this.#drag = point;
      this.setAttribute('data-pulling', '');
      this.#react('tailstart', side);
    } else if (part === 'ear' || part === 'hat') this.play(part, side);
    this.#track(e);
  };
  #up = (e: PointerEvent) => {
    const grab = this.#press;
    if (!grab || e.pointerId !== grab.id) return;
    this.#press = undefined;
    if (this.hasPointerCapture(e.pointerId)) this.releasePointerCapture(e.pointerId);
    if (grab.part === 'tail') {
      this.removeAttribute('data-pulling');
      const side = this.#art!.local(grab.point).x < 0 ? -1 : 1;
      this.#drag = undefined;
      this.#react('tailend', side);
      this.#motion.play('tug', side, true);
    } else if (grab.part === 'face' && e.type === 'pointerup') {
      if (grab.pet) this.#motion.play('pet', grab.side);
      else {
        const now = performance.now();
        this.#taps = now - this.#lastTap < 410 ? this.#taps + 1 : 1;
        this.#lastTap = now;
        if (this.#taps >= 3) {
          this.#taps = 0;
          this.play('dizzy', grab.side);
        } else this.play('tap', grab.side);
      }
    }
    if (e.pointerType === 'touch') this.#near = undefined;
  };
  connectedCallback() {
    if (this.#controller) return;
    this.#controller = new AbortController();
    const { signal } = this.#controller;
    if (!this.#root.querySelector('style')) {
      const sheet = document.createElement('style');
      sheet.textContent = style;
      this.#frame.className = 'wrap';
      this.#frame.innerHTML = '<span class="hand"><slot name="tail"></slot></span>';
      const slot = this.#frame.querySelector('slot')!;
      const assigned = () => {
        slot.parentElement!.hidden = !slot.assignedElements().length;
      };
      slot.addEventListener('slotchange', () => {
        assigned();
        if (this.#fixed) this.#paint(0, true);
      });
      this.#root.append(sheet, this.#frame);
      assigned();
    }
    this.#attributes();
    this.#newMotion();
    this.#build();
    this.#paint(0, true);
    this.addEventListener('pointerdown', this.#down, { signal });
    this.addEventListener('pointermove', this.#localTrack, { signal, passive: true });
    this.addEventListener(
      'pointerleave',
      () => {
        if (this.follow === 'local' && !this.#press) this.#near = undefined;
      },
      { signal },
    );
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      this.addEventListener(ev, this.#up, { signal });
    this.addEventListener(
      'keydown',
      (e) => {
        if (this.#passive || e.repeat) return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (this.state === 'sleeping') {
            this.state = 'idle';
            this.play('wake');
          } else this.play(e.key === ' ' ? 'jump' : 'wave');
        }
      },
      { signal },
    );
    window.addEventListener('blur', this.#cancel, { signal });
    document.addEventListener('visibilitychange', this.#sync, { signal });
    this.#reduce.addEventListener('change', this.#onPreference, { signal });
    this.#ro = new ResizeObserver(([entry]) => {
      this.#width = entry.contentRect.width || this.size;
      this.#art?.fit(this.#width, entry.contentRect.height);
      if (this.#fixed) this.#paint(0, true);
    });
    this.#ro.observe(this);
    this.#visible = true;
    this.#io = new IntersectionObserver(([entry]) => {
      this.#visible = entry.isIntersecting;
      this.#sync();
    });
    this.#io.observe(this);
    this.#sync();
  }
  disconnectedCallback() {
    this.#controller?.abort();
    this.#controller = undefined;
    this.#ro?.disconnect();
    this.#io?.disconnect();
    this.#visible = false;
    if (this.#handlePage) window.removeEventListener('pointermove', this.#track);
    this.#handlePage = false;
    this.#looking = undefined;
    this.#sync();
    this.#motion.resetInput();
  }
  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    if (old === value || !this.#controller) return;
    if (name === 'seed' || name === 'temperament') this.#newMotion();
    if (name === 'color' || name === 'hat') {
      this.#cancel();
      this.#build();
    }
    if (name === 'follow' || name === 'passive' || name === 'static') this.#cancel();
    if (['follow', 'passive', 'static', 'size'].includes(name)) this.#attributes();
    if (['static', 'paused'].includes(name)) this.#sync();
    if (name === 'state') {
      if (this.state === 'sleeping') {
        this.#cancel();
        this.#motion.resetInput();
      }
      this.dispatchEvent(
        new CustomEvent('monkee-change', {
          detail: { state: this.state },
          bubbles: true,
          composed: true,
        }),
      );
    }
    if (this.#fixed || this.paused || name === 'color' || name === 'hat') this.#paint(0, true);
  }
}
if (!customElements.get('monkee-character')) customElements.define('monkee-character', MonkeeCharacter);
