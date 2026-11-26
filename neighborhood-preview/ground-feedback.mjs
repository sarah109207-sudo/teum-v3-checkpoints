import * as T from 'three';

const cues={
  paved:{color:'#cbb9a0',frequency:820,duration:.045},
  parking:{color:'#cbb9a0',frequency:760,duration:.045},
  grass:{color:'#c9d294',frequency:2350,duration:.073},
  flowerbed:{color:'#dcac92',frequency:1780,duration:.068},
  dirt:{color:'#d2ad8a',frequency:475,duration:.061},
  field:{color:'#d2ad8a',frequency:540,duration:.057},
};

export function groundFeedback(scene) {
  const geometry=new T.CircleGeometry(1,8);
  const marks=Array.from({length:6},()=>{
    const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false});
    const mark=new T.Mesh(geometry,material);
    mark.rotation.x=-Math.PI/2;mark.visible=false;scene.add(mark);
    return mark;
  });
  let distance=0, index=0;


  function pass(position,traveled,kind,riding,audio,visuals) {
    distance+=traveled;
    const pace=riding ? 1.22 : .62;
    if(distance<pace)return;
    distance%=pace;
    const cue=cues[kind];
    if(!riding)audio.step(cue);
    if(!visuals||riding&&(kind==='paved'||kind==='parking'))return;
    const mark=marks[index++%marks.length];
    mark.position.copy(position);
    mark.position.y+=.027;
    mark.material.color.set(cue.color);
    mark.userData.life=.29;
    mark.visible=true;
  }

  function update(delta) {
    for(const mark of marks)if(mark.visible) {
      mark.userData.life=Math.max(0,mark.userData.life-delta);
      const ratio=mark.userData.life/.29;
      mark.visible=ratio>0;
      mark.material.opacity=.40*ratio;
      mark.scale.set(.13+.16*(1-ratio),.09+.10*(1-ratio),1);
    }
  }
  return {pass,update};
}
