import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotion } from '../src/motion.ts';
import { hornPose } from '../src/props.ts';

const cues = { state: 'idle', expression: 'auto', pressing: false, reduced: false, preview: false };

test('a one-shot call reaches the mouth before projecting and returns the tail', () => {
  const actor = createMotion('curious', 2);
  const idle = actor.step(0, cues, true);
  assert.equal(idle.carry + idle.sticker, 0);
  actor.play('emphasize');
  const frames = Array.from({length: 120}, () => actor.step(1/60, cues));
  const peaks = frames.filter(p => p.voice > .5);
  assert.ok(peaks.length > 25);
  for (const p of peaks) {
    assert.equal(p.carry, 1);
    assert.equal(p.raise, 1);
    assert.ok(p.calling);
  }
  assert.equal(frames.at(-1).carry, 0);
  assert.equal(frames.at(-1).action, undefined);
});

test('the costume remains independent of speech and the tail slot gets the grip', () => {
  const actor = createMotion('playful', 4);
  const dressed = { ...cues, mustache:true, megaphone:true };
  const idle = actor.step(0, dressed, true);
  assert.equal(idle.raise, 0);
  assert.equal(idle.sticker, 1);
  const speaking = { ...dressed, state:'speaking', level:1, pitch:1 };
  const talk = actor.step(0, speaking, true);
  assert.equal(talk.voice, 1);
  assert.equal(talk.raise, 1);
  assert.ok(hornPose(talk).target.x < hornPose(idle).target.x);
  const quiet = actor.step(0, {...speaking, level:0}, true);
  assert.equal(quiet.voice, 0);
  assert.equal(quiet.raise, 1);
  const occupied = actor.step(.02, {...speaking, occupied:true});
  assert.equal(occupied.carry, 0);
  assert.equal(occupied.sticker, 1);
});

test('a reduced-motion director holds a stable speaking pose', () => {
  const actor = createMotion('curious', 7);
  const c = {...cues, reduced:true, state:'speaking', mustache:true, megaphone:true};
  const a = actor.step(0,c,true);
  assert.equal(a.raise, 1);
  assert.equal(a.sticker, 1);
  assert.ok(a.voice>0);
  assert.deepEqual(actor.step(1/60,c),a);
});
