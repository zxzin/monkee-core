import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotion, actions, states } from '../src/motion.ts';
import { createLid, expressions } from '../src/eyes.ts';

const base = {state:'idle',expression:'auto',pressing:false,reduced:false,preview:false};

test('both lids interpolate from their current contours, including mid-transition reversals',()=>{
  for (const side of [-1,1]) {
    const lid=createLid(side);
    const shapes=new Set();
    for (const name of expressions.slice(1)) {
      const first=lid(name,1/60,0);
      const last=lid(name,0,0,false,true);
      assert.equal((last.match(/Q/g)||[]).length,1);
      assert.equal(/NaN|Infinity/.test(last),false);
      assert.ok(last.endsWith('Z'));
      assert.equal(lid('neutral',0,0),last);
      if(name!=='neutral')assert.notEqual(first,last);
      shapes.add(last);
    }
    assert.equal(shapes.size,12);
  }
});

test('a transient returns to its current state even when changed in flight',()=>{
  const m=createMotion('curious',9);
  for(const action of actions){
    m.play(action);
    m.step(.03,base);
    const changed={...base,state:'sleeping'};
    let p;
    for(let i=0;i<110;i++)p=m.step(1/60,changed);
    assert.equal(p.action,undefined);
    assert.equal(p.face,'sleep');
  }
});

test('reduced motion is a stable representative pose and follows state changes',()=>{
  for (const state of states) {
    const m=createMotion('playful',1);
    const a={...base,state,reduced:true};
    const first=m.step(1/60,a,true);
    assert.deepEqual(m.step(1/30,a),first);
  }
});

test('different audio levels drive the speaking silhouette',()=>{
 const low=createMotion('careful',1),high=createMotion('careful',1);
 const a={...base,state:'speaking'};
 const pose=low.step(.03,{...a,level:0},true);
 const emphatic=high.step(.03,{...a,level:1},true);
 assert.ok(emphatic.dy<pose.dy && emphatic.r<pose.r && emphatic.lift>pose.lift);
});

test('smiling preserves the open-eye gap and eases outward with the contour', () => {
  const lids = [-1, 1].map(side => createLid(side));
  function measure(face, dt = 0, snap = false) {
    const [left, right] = lids.map(lid => {
      const values = lid(face, dt, 0, false, snap).match(/-?[\d.]+/g).map(Number);
      const xs = values.filter((_, i) => i % 2 === 0);
      const min = Math.min(...xs), max = Math.max(...xs);
      return { min, max, center: (min + max) / 2 };
    });
    assert.ok(Math.abs(left.center + right.center) < .001);
    return { inward: left.max - right.min, shift: right.center };
  }
  const open = measure('neutral', 0, true);
  const moving = measure('smile', 1 / 60);
  const interrupted = measure('neutral', 1 / 60);
  const smile = measure('smile', 0, true);
  assert.ok(Math.abs(open.inward - smile.inward) < .005);
  assert.ok(open.shift < interrupted.shift && interrupted.shift < moving.shift && moving.shift < smile.shift);
  assert.deepEqual(measure('neutral', 0, true), open);
});

test('smile has a shallow rounded inner arch with raised outer corners', () => {
  for (const side of [-1, 1]) {
    const d = createLid(side)('smile', 0, 0, false, true);
    const values = d.split('Q')[1].match(/-?[\d.]+/g).map(Number);
    const knots = Array.from({length: 48}, (_, i) => values.slice(4 * i, 4 * i + 2));
    const ys = knots.map(([, y]) => y);
    assert.ok(Math.max(...ys) - Math.min(...ys) < .26);
    // The lower rim traverses the arch from right to left without folding back.
    for (let i = 17; i <= 32; i++) assert.ok(knots[i][0] < knots[i - 1][0]);
    assert.ok(side * (knots[16][1] - knots[32][1]) < 0);
  }
});

test('a smile can interrupt a blink without reopening the eye for one frame', () => {
  const lid = createLid(-1);
  const blinking = lid('neutral', 1 / 60, .92);
  assert.equal(lid('smile', 0, 0), blinking);
  const motion = createMotion('curious', 0);
  const held = {...base, pressing: true};
  assert.equal(motion.step(.05, held).blush, 0);
  assert.equal(motion.step(.12, held).face, 'smile');
  for (let i = 0; i < 190; i++) motion.step(.01, held);
  motion.play('pet');
  assert.equal(motion.step(.01, base).blush, 1);
  motion.stopAction();
  for (let i = 0; i < 18; i++) {
    const pose = motion.step(.01, base);
    assert.equal(pose.blinkL + pose.blinkR, 0);
    if (i === 17) assert.equal(pose.blush, 0);
  }
  assert.equal(motion.step(0, {...base, expression: 'smile', reduced: true}).blush, 1);
});

test('an idle jump smiles in flight and settles after landing', () => {
  const motion = createMotion('curious', 7);
  motion.play('jump');
  const faces = Array.from({length: 100}, () => motion.step(.01, base).face);
  assert.deepEqual(faces.filter((face, i) => face !== faces[i - 1]),
    ['squeeze', 'smile', 'squeeze', 'neutral']);
});
