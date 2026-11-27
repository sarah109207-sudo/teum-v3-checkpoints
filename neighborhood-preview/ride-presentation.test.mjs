import assert from 'node:assert/strict';
import test from 'node:test';
import { rideDurations,ridePresentation } from './ride-presentation.mjs';

test('default trips finish automatically within their presentation limits',()=>{
  for(const [kind,duration] of Object.entries(rideDurations)) {
    const ride=ridePresentation(kind);
    ride.tick(16000);
    assert.equal(ride.tick(16000+duration-1).finished,false);
    assert.equal(ride.tick(16000+duration).finished,true);
  }
  assert(rideDurations.local<=10000);
  assert(rideDurations.train+rideDurations.transfer<=15000);
  assert(rideDurations.express<=15000);
});

test('manual and automatic skip allow a second of scenery and the complete fade',()=>{
  for(const kind of ['local','train','express','subway']) {
    const ride=ridePresentation(kind,{skip:true});
    ride.tick(500);
    assert.equal(ride.tick(1499).fade,0);
    assert(ride.tick(1700).fade>0);
    assert.equal(ride.tick(1850).finished,true);
  }
  const ride=ridePresentation('local');
  ride.tick(500);ride.tick(800);ride.requestSkip();
  ride.pause();ride.tick(7000);
  assert.equal(ride.frame().elapsed,300);
  assert.equal(ride.tick(8350).finished,true);
});

test('the KTX transfer keeps its full scene and queues skip for the next leg',()=>{
  const transfer=ridePresentation('transfer',{skip:true});
  transfer.tick(0);
  assert.equal(transfer.tick(1350).finished,false);
  const finished=transfer.tick(rideDurations.transfer);
  assert(finished.required&&finished.requested&&finished.finished);
  const train=ridePresentation('train',{skip:finished.requested});
  train.tick(rideDurations.transfer);
  assert.equal(train.tick(rideDurations.transfer+1350).finished,true);
});
