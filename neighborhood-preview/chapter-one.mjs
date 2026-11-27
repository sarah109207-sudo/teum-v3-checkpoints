import { settlementActive,settlementOf } from './settlement-state.mjs';

export const chapterOneLocked=state=>settlementOf(state)?settlementActive(state):!!state&&!state.chapterTwo&&!state.chapterThree&&
  !state.story?.chapter2&&(state.story?.endingBeat??0)<3&&
  (!state.depth?.diary?.fragments?.includes(1)||!!state.depth.townWelcomePending);

export const townUnlockedMessage='이제 조치원을 자유롭게 돌아다닐 수 있어요';

export function guidanceHelp() {
  let destination,origin,best,areaAt,areaTime,lostTime,counted;
  function reset(key,gap,x,z) {
    destination=key;origin=best=gap;areaAt={x,z};areaTime=lostTime=0;counted=false;
  }
  return {
    update({key,gap,x,z,seconds,moving,alreadyAsked}) {
      if(destination!==key)reset(key,gap,x,z);
      if(!key||!moving)return {};
      if(gap<best-3) {best=gap;lostTime=0;counted=false;}
      else lostTime+=seconds;
      if(Math.hypot(x-areaAt.x,z-areaAt.z)>10||gap<best+1&&lostTime===0) {
        areaAt={x,z};areaTime=0;
      } else areaTime+=seconds;
      const lost=lostTime>=30&&!counted;
      if(lost)counted=true;
      return {offer:!alreadyAsked&&gap>4&&(areaTime>=20||gap>=origin+15),lost};
    },
  };
}
