import assert from 'node:assert/strict';
import test from 'node:test';
import { osmAlleys, osmAlleyContains, osmAlleyRoute, osmAlleyStart, osmAlleyStep } from './osm-alley.mjs';
import { osm } from './osm-navigation.mjs';
import { obstructionBetween, terrainObstacle } from './terrain.mjs';
import { alleyDistance, alleyWalk } from './small-alley.mjs';

test('the nine OSM alley stops all sit at open entrances within 100 mapped metres',()=>{
  assert.equal(osmAlleys.housing.places.length,5);
  assert.equal(osmAlleys.health.places.length,4);
  for(const area of Object.values(osmAlleys)) {
    assert(area.main.lengths.at(-1)/osm.scale<100);
    for(const site of area.places) {
      assert(osmAlleyContains(area,site.door),site.id);
      assert.equal(terrainObstacle(...site.door),'',site.id);
      if(site.osmId)assert(osm.buildings.some(([id])=>id===site.osmId));
    }
  }
  assert.equal(osmAlleyStart('housing',1,'rent').osmId,'1420199295');
  assert.equal(osmAlleyStart('health',1).id,'room');
});

test('all 32 distinct door routes follow the allowed paths without crossing OSM obstacles',()=>{
  let routes=0;
  for(const area of Object.values(osmAlleys))for(const start of area.places)for(const target of area.places) {
    if(target===start)continue;
    const route=osmAlleyRoute(area,start.door,target);
    assert.deepEqual(route.at(-1),target.door);
    let prior=start.door;
    for(const point of route){
      assert.equal(obstructionBetween(prior,point),'',start.id+'/'+target.id);
      prior=point;
    }
    let position=start.door,remaining=route;
    while(remaining.length){
      ({position,remaining}=alleyWalk(position,remaining,.21));
      assert(osmAlleyContains(area,position));
    }
    routes++;
  }
  assert.equal(routes,32);
});

test('tapping a second doorway redirects from the moving character and can return to its old door',()=>{
  const area=osmAlleys.housing,[villa,office,center]=area.places;
  const travel=alleyWalk(villa.door,osmAlleyRoute(area,villa.door,office),2.5);
  assert(travel.remaining.length);
  for(const destination of [villa,center]) {
    const reroute=osmAlleyRoute(area,travel.position,destination);
    assert.deepEqual(alleyWalk(travel.position,reroute,30).position,destination.door);
  }
});

test('all nine doorway aprons are exempt from the episode boundary but keep wall collision',()=>{
  for(const [episode,area] of Object.entries(osmAlleys))for(const site of area.places) {
    const [x,z]=site.door;
    const length=alleyDistance(site.door,site.facade);
    const dx=(site.facade[0]-x)/length,dz=(site.facade[1]-z)/length;
    const label=episode+'/'+site.id;
    for(const across of [-.45,0,.45]) {
      const target=[x+dx*.30-dz*across,z+dz*.30+dx*across];
      assert(osmAlleyContains(area,target),label);
      const step=osmAlleyStep(area,site.door,target[0]-x,target[1]-z);
      assert.equal(step.limited,false,label);
      if(!obstructionBetween(site.door,target))assert(alleyDistance(step.position,target)<.001,label);
      else assert(alleyDistance(step.position,target)>.001,label);
      assert.equal(terrainObstacle(...step.position),'',label);
    }
    const intoFacade=[x+dx*(length+.3),z+dz*(length+.3)];
    const step=osmAlleyStep(area,site.door,intoFacade[0]-x,intoFacade[1]-z);
    assert(!step.limited,label);
    assert(!terrainObstacle(...step.position),label);
  }
});

test('manual movement reaches but never crosses the excluded area in either episode',()=>{
  for(const [episode,direction] of [['housing',-1],['health',1]]) {
    const area=osmAlleys[episode],start=osmAlleyStart(episode,1).door;
    assert(!osmAlleyContains(area,[start[0],start[1]+direction*9]));
    let position=start,edge=false;
    for(let tick=0;tick<60;tick++) {
      const step=osmAlleyStep(area,position,0,direction*.09);
      assert(osmAlleyContains(area,step.position));
      if(edge)assert(alleyDistance(position,step.position)<.01);
      position=step.position;
      edge||=step.limited;
    }
    assert(edge);
  }
});
