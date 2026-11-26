export const thoughts={
  charger:'충전기, 책상에 뒀던가?',
  phone:'저 폰에도 내 일기가 있을까?',
  door:'이제 나가 볼까?',
  orbit:'이 골목은 어떻게 생겼지?',
  log:'할 일이 뭐였더라?',
  map:'어디로 가면 되려나?',
  diary:'미래의 나는 뭘 적어 둔 걸까?',
  q1:'전입신고부터 해야 하나…',
  q4:'교수님께 진로 얘기를 꺼내 볼까?',
  dorm:'유리랑 생활관 안내부터 읽어 볼까?',
  commute:'집에 가는 막차가 몇 시였더라?',
  move:'학교 근처에 방을 구해 볼까?',
  checkout:'이 짐을 어디에 두지?',
  next:'저쪽에 먼저 가 볼까?',
  done:'벌써 여기까지 왔네.',
};

export const thoughtIdleMs=10000,thoughtOpenMs=4000;

export function thoughtTiming() {
  let goal,queued=false,until=0,idleAt=0,idleShown=false,blocked=true,openedWhileMoving=false;
  return {
    goal(key) {
      if(goal!==key){goal=key;queued=!!key;until=0;}
    },
    event() {if(goal)queued=true;},
    open(now,moving=false) {until=now+thoughtOpenMs;idleAt=now;idleShown=false;openedWhileMoving=moving;},
    tick(now,{moving=false,obscured=false}={}) {
      if(!goal||moving&&!openedWhileMoving||obscured) {
        openedWhileMoving=false;
        until=0;idleAt=now;idleShown=false;blocked=true;
        return false;
      }
      if(moving){blocked=true;return now<until;}
      openedWhileMoving=false;
      if(blocked){idleAt=now;blocked=false;}
      if(queued) {
        queued=false;until=now+thoughtOpenMs;idleAt=now;idleShown=false;
      } else if(!idleShown&&now-idleAt>=thoughtIdleMs) {
        idleShown=true;until=now+thoughtOpenMs;
      }
      return now<until;
    },
  };
}
