import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { introFrame } from './intro-clock.mjs';

const timeline = JSON.parse(readFileSync(new URL('./intro-timeline.json', import.meta.url)));

test('trailer captions switch at their authored edit boundaries', () => {
  for (const { start, end, text } of timeline.captions) {
    assert.equal(introFrame(timeline, start).caption, text);
    assert.equal(introFrame(timeline, end - .001).caption, text);
    assert.notEqual(introFrame(timeline, end).caption, text);
  }
  assert.equal(timeline.duration, 25);
  assert.equal(timeline.skipAfter, 1);
  assert.equal(introFrame(timeline, 20.999).title, false);
  assert.equal(introFrame(timeline, 21).title, true);
  assert.equal(introFrame(timeline, 25).title, true);
});

test('the lock screen accumulates one notification per second and clears before rewind', () => {
  assert.equal(introFrame(timeline, 3.999).lock, false);
  for (const [index, notice] of timeline.lock.notices.entries()) {
    assert.equal(notice.at, 4 + index);
    assert.deepEqual(introFrame(timeline, notice.at).notices, timeline.lock.notices.slice(0, index + 1));
  }
  assert.equal(introFrame(timeline, 8.999).notices.length, 4);
  assert.deepEqual(introFrame(timeline, 9).notices, []);
  assert.equal(introFrame(timeline, 9).lock, false);
});
