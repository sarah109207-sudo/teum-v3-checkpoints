import assert from 'node:assert/strict';
import test from 'node:test';
import { clearOrbitDistance,coastTilt,defaultPitch,roomPitchRange,tiltDrag,townPitchRange } from './world-camera.mjs';
import { cameraInsideBuilding } from './terrain.mjs';
import { osm } from './osm-navigation.mjs';

test('the town and room tilt independently, ease into their stops and never overshoot',()=>{
  for(const limits of [townPitchRange,roomPitchRange]) {
    const [min,max]=limits;
    assert.equal(tiltDrag(defaultPitch,-890,844,.02,limits).pitch,min);
    assert.equal(tiltDrag(defaultPitch,890,844,.02,limits).pitch,max);
    assert.deepEqual(coastTilt(max,1.6,.25,limits),{pitch:max,velocity:0});
    assert.deepEqual(coastTilt(min,-1.6,.25,limits),{pitch:min,velocity:0});
    const near=max-.01;
    const farther=tiltDrag(defaultPitch,4,844,.05,limits).pitch-defaultPitch;
    assert(tiltDrag(near,4,844,.05,limits).pitch-near<farther);
    assert(tiltDrag(min,10,844,.1,limits).pitch>min);
  }
});

test('a release drifts slightly in the same direction and decays to a full stop',()=>{
  let {pitch,velocity}=tiltDrag(defaultPitch,32,844,.1,townPitchRange);
  const released=pitch;
  for(let i=0;i<70;i++)({pitch,velocity}=coastTilt(pitch,velocity,.016,townPitchRange));
  assert(pitch>released&&pitch-released<.16);
  assert.equal(velocity,0);
});

test('camera collision tests building height and finds a free point on the same sight line',()=>{
  const [,meters,,outline]=osm.buildings.find(([,height,,ring])=>height>3&&ring.length<=5);
  const x=outline.reduce((sum,[x])=>sum+x/outline.length,0);
  const z=outline.reduce((sum,[,z])=>sum+z/outline.length,0);
  assert(cameraInsideBuilding(x,.5,z));
  assert(!cameraInsideBuilding(x,meters*.24+1,z));
  assert.equal(clearOrbitDistance(10,()=>false),10);
  const blocked=distance=>distance>=9.4&&distance<=11;
  const adjusted=clearOrbitDistance(10,blocked);
  assert(adjusted<9.4&&!blocked(adjusted));
  assert.equal(clearOrbitDistance(10,()=>true),null);
});
