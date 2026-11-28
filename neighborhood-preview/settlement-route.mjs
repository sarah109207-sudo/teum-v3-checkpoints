import { osm,walkSpeed } from './osm-navigation.mjs';
import { byPlace } from './town.mjs';
import { doorApproach } from './guidance-controls.mjs';
import { nearestOpen } from './terrain.mjs';
import { roadToastMs,settlementSpots } from './settlement-data.mjs';

export const mentorPoint=nearestOpen(settlementSpots.spot_store_flyer.anchor);
export const mentorMeet=nearestOpen({x:-39.5,z:-55.25});
export const mentorTalkPosition=nearestOpen({x:-38.65,z:-55.05});
export const yuriPoint=nearestOpen({x:-31.3,z:1.8});
export const yuriMeet=nearestOpen({x:-31.75,z:1.2});
// This doorway belongs to the fictional story building, separate from the player's home.
export const contractEntry=nearestOpen({x:-24.55,z:6.05});
export const officeEntry=doorApproach(byPlace.office);
export const roadSpotRadius=15*osm.scale;
export const alleyAfterimage={x:-35.7,z:3.35};

const busStop=osm.busStops.find(([name])=>name==='서창리');
export const settlementStarts={
  rent:nearestOpen({x:-34,z:-45}),
  dorm:doorApproach(byPlace.kusDorm),
  commute:nearestOpen({x:busStop[1][0],z:busStop[1][1]}),
};

const flyerStart=4700;
export const centerJourney={
  duration:flyerStart+roadToastMs,
  secondLineAt:2350,
  flyerStart,
  dialogue:[
    ['유리','서류 다 챙겼지? 나 아직 좀 떨려.'],
    ['유리','창구에서 나랑 같이 물어봐 줄래?'],
  ],
};

// Two excerpts from the walkable route, played at walking pace.
const centerShots=[
  {from:[-12.8,11],to:[-3.2,9],eye:[4.7,4.1,5.1]},
  {from:[119.2,34.6],to:[111.6,36.2],eye:[-4.7,4.1,5.1]},
];

export function centerJourneyPose(elapsed,reduced) {
  const second=elapsed>=centerJourney.flyerStart;
  const {from,to,eye}=centerShots[Number(second)];
  const length=Math.hypot(to[0]-from[0],to[1]-from[1]);
  const dx=(to[0]-from[0])/length,dz=(to[1]-from[1])/length;
  const seconds=(elapsed-(second?centerJourney.flyerStart:0))/1000;
  const step=reduced?length*.48:Math.min(length,seconds*walkSpeed*.24);
  const x=from[0]+dx*step,z=from[1]+dz*step,side=second?.9:-.65;
  return {x,z,dx,dz,yx:x+dz*side,yz:z-dx*side,eye,second};
}
