import assert from 'node:assert/strict';
import test from 'node:test';
import { renderBudget } from './render-budget.mjs';

function calibrate(budget,interval) {
  for(let frame=0;frame<240;frame++) {
    const result=budget.sample(interval);
    if(result)return result;
  }
  assert.fail('expected the initial frame measurement to settle');
}

test('render resolution starts at native scale capped at two and adjusts only once',()=>{
  for(const [interval,ratio] of [[16,2],[30,1.5],[49,1.25]]) {
    const budget=renderBudget(3);
    assert.equal(budget.initialRatio,2);
    assert.equal(calibrate(budget,interval).ratio,ratio);
    for(let frame=0;frame<240;frame++)assert.equal(budget.sample(80),null);
  }
  const display=renderBudget(1);
  assert.equal(display.initialRatio,1);
  assert.equal(calibrate(display,45).ratio,1);
});
