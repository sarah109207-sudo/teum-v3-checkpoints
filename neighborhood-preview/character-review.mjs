import * as T from 'three';
import { dialogueCard } from './interface.mjs';
import { createClayPlayer } from './clay-player.mjs';
import { portraitStage } from './dialogue-portrait.mjs';
import { faceReady } from './player-face.mjs';
import { contact } from './scenes.mjs';

const compare=document.querySelector('#compare'), dialogs=document.querySelector('#dialogue-review');
const dialogue=new URLSearchParams(location.search).has('dialogue');

async function drawReview() {
  await faceReady;
  if(dialogue) {
    compare.hidden=true;dialogs.hidden=false;
    document.querySelector('#title').textContent='대화창 상반신 초상화';
    document.querySelector('#subtitle').textContent='같은 3D 모델 · 기본 / 웃음 / 당황';
    const portrait=portraitStage(), profile={playerOutfit:'cardigan'};
    for(const [mood,label,line] of [
      ['neutral','기본','유리야, 오늘 수업 끝났어?'],
      ['smile','웃음','좋아, 오늘은 같이 가자.'],
      ['surprise','당황','어라? 날짜가 왜 3년 뒤야?'],
    ]){
      const item=document.createElement('article');item.className='dialog-example';
      item.innerHTML=`<h2>${label}</h2><div class="dialog-preview"><img class="game-shot" alt="">
        <section class="panel dialogue">${dialogueCard('고세종',line,['<button type="button" class="primary">계속</button>'])}</section></div>`;
      dialogs.append(item);
      portrait.attach(item.querySelector('.dialogue-portrait'),profile,'me',mood);
      await portrait.ready();
      portrait.draw(970,false);
    }
    return;
  }
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.NeutralToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  for(const [id,playerOutfit,close] of [['front','cardigan',true],['cardigan','cardigan',false],['windbreaker','windbreaker',false]]) {
    const canvas=document.getElementById(id);
    const scene=new T.Scene(), aspect=canvas.width/canvas.height, vertical=close?.93:2.28;
    scene.background=new T.Color(close?'#e8dfcf':'#ece3d7');
    const light=new T.DirectionalLight('#fff1df',2.30);light.position.set(-3,5,5);
    scene.add(light,new T.HemisphereLight('#fff7ef','#beac9e',1.90));
    const edge=new T.DirectionalLight('#ffd6ae',2.21);edge.position.set(3,3,-5);scene.add(edge);
    if(!close)contact(scene,1.20,.86,0,0,.55);
    const model=createClayPlayer(scene,{playerOutfit});
    model.root.rotation.y=close?0:.12;
    model.animate(.016,1,false);
    const camera=new T.OrthographicCamera(-vertical*aspect/2,vertical*aspect/2,vertical/2,-vertical/2,.1,12);
    camera.position.set(0,close?1.78:1.37,5);
    camera.lookAt(0,close?1.76:1.04,0);
    renderer.setSize(canvas.width,canvas.height,false);
    renderer.render(scene,camera);
    canvas.getContext('2d').drawImage(renderer.domElement,0,0);
    model.dispose();
  }
  renderer.dispose();
}

drawReview().then(()=>{document.documentElement.dataset.ready='true';});
