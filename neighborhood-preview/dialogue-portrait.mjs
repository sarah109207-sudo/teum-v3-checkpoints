import * as T from 'three';
import { createProjectedCast } from './projected-cast.mjs';
import { playerPreset } from './player-presets.mjs';
import { createSettlementClerk,createSettlementMentor,settlementBrokerCast } from './settlement-stage.mjs';

const castAliases={broker:settlementBrokerCast,boss:'sheet-m5',career:'sheet-f5',patrol:'sheet-m6',neighbor:'youngMan'};
const speakerNames=Object.freeze({
  '집주인 아주머니':'landlord','민원 주무관':'clerk','주무관':'clerk','정 교수님':'prof','유리':'yuri',
  '민지':'minji','태오':'taeo','사장님':'boss','편의점 사장님':'boss','모퉁이 편의점':'boss',
  '경력개발센터 직원':'career','순찰 경찰':'patrol','미래의 나':'me','3년 뒤의 나':'me',
  '할머니':'grandma','동기':'classmate','꿀팁 형':'mentor','중개인':'broker',
});

export function portraitSlot(sender) {
  const speaker=speakerNames[sender]??sender;
  if(!/^[a-zA-Z][a-zA-Z0-9-]*$/.test(speaker??'')||speaker==='sys')return '';
  return `<div class="dialogue-portrait" aria-hidden="true" data-speaker="${speaker}"><canvas width="224" height="284"></canvas></div>`;
}

export function portraitStage() {
  let renderer, generation=0;
  const frames=new Map();
  const stage=new T.Scene();
  stage.background=new T.Color('#e4d8c6');
  stage.add(new T.HemisphereLight('#fff5e7','#b3a097',2.05));
  const light=new T.DirectionalLight('#fff3e6',2.45);
  light.position.set(-3,4,5);stage.add(light);
  const rim=new T.DirectionalLight('#ffe8c5',2.08);
  rim.position.set(3,3,-5);stage.add(rim);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,12);

  function frame(root,staffBadge) {
    const bounds=new T.Box3().setFromObject(root);
    const height=bounds.max.y-bounds.min.y;
    const half=Math.max(height*(staffBadge?.29:.262),(bounds.max.x-bounds.min.x)*.54*284/224,.26);
    const wide=half*224/284;
    const center=(bounds.min.x+bounds.max.x)*.5;
    const aim=bounds.max.y+height*.059-half;
    camera.left=-wide;camera.right=wide;camera.top=half;camera.bottom=-half;
    camera.position.set(center+.04,aim+.025,5);
    camera.lookAt(center,aim,0);
    camera.updateProjectionMatrix();
  }

  function portrait(key,expression) {
    const cacheKey=key+'/'+(expression??'plain');
    if(frames.has(cacheKey))return frames.get(cacheKey);
    const task=(async()=>{
      if(!renderer) {
        renderer=new T.WebGLRenderer({antialias:true});
        renderer.setSize(224,284,false);
        renderer.outputColorSpace=T.SRGBColorSpace;
        renderer.toneMapping=T.NeutralToneMapping;
      }
      // Never put a world actor or world geometry in this scene.
      const options={shadow:false,expression};
      const model=key==='mentor'?createSettlementMentor(stage):key==='clerk'?
        createSettlementClerk(stage,options):createProjectedCast(stage,key,options);
      stage.remove(model.root);
      await model.ready;
      stage.add(model.root);
      try {
        const staffBadge=!!model.root.getObjectByName('StaffLanyard');
        frame(model.root,staffBadge);
        renderer.render(stage,camera);
        const canvas=document.createElement('canvas');
        canvas.width=224;canvas.height=284;
        canvas.getContext('2d').drawImage(renderer.domElement,0,0);
        return {canvas,id:model.root.name,staffBadge};
      } finally {
        stage.remove(model.root);
        model.root.traverse(node=>{
          node.skeleton?.dispose();
          if(node.geometry?.userData.temporaryExpression)node.geometry.dispose();
        });
      }
    })();
    frames.set(cacheKey,task);
    task.catch(()=>frames.delete(cacheKey));
    return task;
  }

  async function show(container,profile) {
    const current=++generation;
    await Promise.all(Array.from(container.querySelectorAll('.dialogue-portrait[data-speaker]'),async mount=>{
      const speaker=mount.dataset.speaker;
      const key=speaker==='me'?(playerPreset(profile?.preset)?.cast??'sheet-f3'):(castAliases[speaker]??speaker);
      try {
        const art=await portrait(key,mount.closest('.settlement-face')?.dataset.face);
        if(current!==generation)return;
        mount.firstElementChild.getContext('2d').drawImage(art.canvas,0,0);
        mount.dataset.source='character-sheet';
        mount.dataset.model=art.id;
        if(__TEUM_PORTRAIT_AUDIT__&&art.staffBadge)mount.dataset.staffBadge='true';
      } catch(error) {
        if(current!==generation)return;
        mount.dataset.portraitError=error.message;
        console.error(error);
      }
    }));
  }

  return {show,dispose(){
    ++generation;
    frames.clear();
    renderer?.dispose();
  }};
}
