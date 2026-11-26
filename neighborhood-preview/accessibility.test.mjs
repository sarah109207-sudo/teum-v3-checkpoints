import test from 'node:test';
import assert from 'node:assert/strict';
import { playerAccessibility } from './accessibility.mjs';

test('reader settings start from the device and keep explicit preferences after reload',()=>{
  const entries=new Map();
  const storage={getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)};
  const system=new EventTarget();
  const root={dataset:{}};
  system.matches=false;
  const reader=playerAccessibility(root,storage,system);
  assert.deepEqual(root.dataset,{textSize:'normal',reducedMotion:'false',motion:'full'});
  system.matches=true;
  system.dispatchEvent(new Event('change'));
  assert.equal(reader.matches,true);
  reader.setTextSize('large');
  reader.toggleMotion();
  const restored={dataset:{}};
  playerAccessibility(restored,storage,system);
  assert.deepEqual(restored.dataset,{textSize:'large',reducedMotion:'false',motion:'full'});
});

test('malformed or blocked storage still lets players set session preferences',()=>{
  const root={dataset:{}};
  const reader=playerAccessibility(root,{getItem:()=>'{',setItem:()=>{throw Error('blocked');}},{matches:false});
  reader.setTextSize('large');
  reader.toggleMotion();
  assert.deepEqual(root.dataset,{textSize:'large',reducedMotion:'true',motion:'reduced'});
});
