import assert from 'node:assert/strict';
import test from 'node:test';
import { osm, worldBounds } from './osm-navigation.mjs';
import { clearWalking, slowsScooter, surfaceUnder, walkingRoute } from './street-access.mjs';
import { obstructionBetween, terrainObstacle, terrainStep } from './terrain.mjs';
import { byPlace } from './town.mjs';

const point=([x,z])=>({x,z});
const at=place=>({x:place.doorX,z:place.doorZ});

test('open land, parking, the campus field and the curb share continuous walking',()=>{
  for(const [kind,a,b] of [
    ['grass',[4,-95],[4.5,-94.6]],
    ['parking',[12.594,-89.126],[12.74,-88.9]],
    ['field',[8.112,-110.001333],[8.24,-109.89]],
    ['paved',[18.5,-90.75],[19.25,-90.75]],
  ]) {
    assert.equal(surfaceUnder(...a),kind);
    assert(clearWalking(...a)&&clearWalking(...b));
    const moved=terrainStep(...a,b[0]-a[0],b[1]-a[1]);
    assert.deepEqual([moved.x,moved.z,moved.blocked],[...b,'']);
    assert.equal(walkingRoute(point(a),point(b)).length,1);
  }
  assert.equal(clearWalking(worldBounds.left-2,worldBounds.back-2),true);
  assert(slowsScooter('grass')&&slowsScooter('flowerbed'));
  assert(!slowsScooter('parking')&&!slowsScooter('paved'));
});

test('walls start at the rendered footprint, clip the step, and allow a close pass outside',()=>{
  const [a,b]=osm.landmarks.home.outline;
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const nx=(b[1]-a[1])/len,nz=(a[0]-b[0])/len;
  const on=(distance)=>[mx+nx*distance,mz+nz*distance];
  const normal=terrainObstacle(...on(.02))==='wall'?-1:1;
  const outside=on(normal*.015),inside=on(-normal*.015);
  assert.equal(terrainObstacle(...outside),'');
  assert.equal(terrainObstacle(...inside),'wall');
  const target=on(-normal*.95);
  const step=terrainStep(...outside,target[0]-outside[0],target[1]-outside[1]);
  assert.equal(step.blocked,'wall');
  assert.equal(terrainObstacle(step.x,step.z),'');
  assert(Math.hypot(step.x-mx,step.z-mz)<.002);
  const parallel=[outside[0]+(b[0]-a[0])/5,outside[1]+(b[1]-a[1])/5];
  assert.equal(obstructionBetween(outside,parallel),'');
});

test('water and rail are barriers while mapped rail crossings remain navigable',()=>{
  assert(osm.waters.some(line=>line.some(p=>terrainObstacle(...p)==='water')));
  assert(osm.rails.some(line=>line.some(p=>terrainObstacle(...p)==='rail')));
  const underpass=osm.crossings.find(([id])=>id==='475819977')[4];
  assert(underpass.slice(1).every((next,i)=>!obstructionBetween(underpass[i],next)));
  const route=walkingRoute(at(byPlace.hall),at(byPlace.station));
  assert(route.length);
  assert.deepEqual(route.at(-1),at(byPlace.station));
});
