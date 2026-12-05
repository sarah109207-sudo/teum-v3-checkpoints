import * as T from 'three';
import assets from 'teum-character-assets';
import { clayLook } from './world-clay-style.mjs';
import { createWorldClay } from './world-clay-cast.mjs';
import { createPortraitCast } from './settlement-stage.mjs';
import { settlementMentorName } from './settlement-data.mjs';
import { mePortraitSlots,mePortraitURL } from './me-portrait.mjs';

const castAliases={career:'sheet-f5',patrol:'sheet-m6'};
const portraitWidth=224,portraitHeight=284;
const referencePortraits=new Set(['landlord','broker','yuri','me','center-clerk','cafe-owner']);
const speakerNames=Object.freeze({
  '집주인':'landlord','집주인 아주머니':'landlord','민원 주무관':'clerk','주무관':'clerk','정 교수님':'prof','유리':'yuri',
  '민지':'minji','태오':'taeo','사장님':'boss','편의점 사장님':'boss','틈새마트':'boss',
  '경력개발센터 직원':'career','순찰 경찰':'patrol','나':'me','미래의 나':'me','3년 뒤의 나':'me',
  '할머니':'grandma','동기':'classmate',[settlementMentorName]:'mentor','중개인':'broker','임대인 대리인':'proxy','인사 담당자':'hr',
});

export function portraitSlot(sender,slot) {
  const speaker=speakerNames[sender]??sender;
  if(!/^[a-zA-Z][a-zA-Z0-9-]*$/.test(speaker??'')||speaker==='sys')return '';
  const slots=speaker==='me'?mePortraitSlots:['default','flustered','accepted'];
  const expression=slots.includes(slot)?` data-portrait-slot="${slot}"`:'';
  return `<div class="dialogue-portrait" aria-hidden="true" data-speaker="${speaker}"${expression}><canvas width="${portraitWidth}" height="${portraitHeight}"></canvas></div>`;
}

function portraitDensity(canvas) {
  const width=canvas.clientWidth/portraitWidth,height=canvas.clientHeight/portraitHeight;
  return Math.min(2,Math.max(1,Math.ceil(Math.max(width,height)*(globalThis.devicePixelRatio||1))));
}

export function portraitStage({playerIllustration=true,canRender=()=>true}={}) {
  let renderer, generation=0;
  const frames=new Map(),images=new Map();
  const opaqueBottoms=new WeakMap();
  const stage=new T.Scene();
  const background=new T.Color('#e4d8c6');
  stage.add(new T.HemisphereLight('#fff5e7','#b3a097',2.05));
  const light=new T.DirectionalLight('#fff3e6',2.45);
  light.position.set(-3,4,5);stage.add(light);
  const rim=new T.DirectionalLight('#ffe8c5',2.08);
  rim.position.set(3,3,-5);stage.add(rim);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,12);

  function frame(root,staffBadge) {
    const bounds=new T.Box3().setFromObject(root);
    const height=bounds.max.y-bounds.min.y;
    const half=Math.max(height*(staffBadge?.29:.262),(bounds.max.x-bounds.min.x)*.54*portraitHeight/portraitWidth,.26);
    const wide=half*portraitWidth/portraitHeight;
    const center=(bounds.min.x+bounds.max.x)*.5;
    const aim=bounds.max.y+height*.059-half;
    camera.left=-wide;camera.right=wide;camera.top=half;camera.bottom=-half;
    camera.position.set(center+.04,aim+.025,5);
    camera.lookAt(center,aim,0);
    camera.updateProjectionMatrix();
  }

  function portrait(key,expression,player,transparent,density) {
    const cacheKey=(player?'player/':'npc/')+key+'/'+(expression??'plain')+'/'+density+(transparent?'/transparent':'');
    if(frames.has(cacheKey))return frames.get(cacheKey);
    const task=(async()=>{
      if(!renderer) {
        renderer=new T.WebGLRenderer({antialias:true,alpha:true});
        renderer.outputColorSpace=T.SRGBColorSpace;
        renderer.toneMapping=T.NeutralToneMapping;
      }
      // Never put a world actor or world geometry in this scene.
      const options={shadow:false,expression,originalFabric:transparent};
      const model=player?createWorldClay(stage,'me',{profile:{preset:key},shadow:false}):createPortraitCast(stage,key,options);
      stage.remove(model.root);
      await model.ready;
      stage.add(model.root);
      try {
        const staffBadge=!!model.root.getObjectByName('StaffLanyard');
        frame(model.root,staffBadge);
        stage.background=transparent?null:background;
        const width=portraitWidth*density,height=portraitHeight*density;
        if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height,false);
        renderer.render(stage,camera);
        const canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=height;
        canvas.getContext('2d').drawImage(renderer.domElement,0,0);
        return {canvas,id:model.root.name,staffBadge,...(player&&{source:'unified-clay'})};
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

  function opaqueBottom(source) {
    if(opaqueBottoms.has(source))return opaqueBottoms.get(source);
    const {width,height}=source;
    const copy=document.createElement('canvas');
    copy.width=width;copy.height=height;
    const context=copy.getContext('2d',{willReadFrequently:true});
    context.drawImage(source,0,0);
    const {data}=context.getImageData(0,0,width,height);
    let bottom=height;
    const minimum=Math.max(1,Math.ceil(width*.05));
    for(;bottom>0;bottom--){
      let opaque=0;
      const end=bottom*width*4;
      for(let alpha=end-width*4+3;alpha<end&&opaque<minimum;alpha+=4)
        opaque+=Number(data[alpha]>=248);
      if(opaque>=minimum)break;
    }
    const lastRow=bottom||height;
    opaqueBottoms.set(source,lastRow);
    return lastRow;
  }

  function image(url) {
    if(!url)return null;
    if(!images.has(url)){
      const art=new Image();
      art.src=url;
      images.set(url,art.decode().then(()=>art,()=>null));
    }
    return images.get(url);
  }

  async function portraitImage(speaker,slot) {
    const fromReference=referencePortraits.has(speaker);
    const artwork=speaker==='yuri'?'yuri-v2':speaker;
    const imageURL=expression=>speaker==='me'?mePortraitURL(expression):`/characters/portraits/${artwork}-${expression}.webp`;
    const variants=fromReference?Object.fromEntries((speaker==='me'?mePortraitSlots:['default','flustered','accepted'])
      .map(variant=>[variant,imageURL(variant)])):assets.rebuttalPortraits?.[speaker];
    if(!variants)return null;
    const requested=await image(variants[slot]);
    const art=requested??(slot==='default'?null:await image(variants.default));
    return art?{canvas:art,id:speaker,source:fromReference?'reference-portrait':'rebuttal-image',slot:requested?slot:'default'}:null;
  }

  async function show(container,profile) {
    const current=++generation;
    await Promise.all(Array.from(container.querySelectorAll('.dialogue-portrait[data-speaker]'),async mount=>{
      const speaker=mount.dataset.speaker;
      const key=speaker==='me'?clayLook(profile?.preset).id:(castAliases[speaker]??speaker);
      try {
        const canvas=mount.firstElementChild,density=portraitDensity(canvas);
        const paperEdge=mount.closest('.rebut-portrait,.settlement-speaking .settlement-face,.dialogue-layout');
        const slot=mount.dataset.portraitSlot,expression=mount.closest('[data-face]')?.dataset.face;
        const meSlot=slot??(expression==='surprised'?'worried':expression==='smile'?'relieved':'default');
        let prepared;
        if(speaker==='me'){
          if(playerIllustration&&mount.closest('.settlement-photo')){
            const graduation=await image('/characters/me-default.webp');
            if(graduation)prepared={canvas:graduation,id:'char-me',source:'char-me',slot:'default'};
          }
          if(playerIllustration&&!prepared)prepared=await portraitImage(speaker,meSlot);
        } else {
          prepared=await portraitImage(speaker,slot??(expression==='surprised'?'flustered':
            expression==='smile'&&referencePortraits.has(speaker)?'accepted':'default'));
        }
        const modelExpression=slot==='flustered'?'surprised':slot==='accepted'?'smile':expression;
        if(!prepared&&!canRender())return;
        const art=prepared??await portrait(key,modelExpression,speaker==='me',
          Boolean(slot||mount.closest('.rebut-portrait,.final-graduation')),density);
        if(current!==generation)return;
        canvas.width=portraitWidth*density;
        canvas.height=portraitHeight*density;
        const ctx=canvas.getContext('2d');
        const scaleX=canvas.width/art.canvas.width,scaleY=canvas.height/art.canvas.height;
        const scale=prepared?Math.max(scaleX,scaleY):Math.min(scaleX,scaleY);
        const width=art.canvas.width*scale,height=art.canvas.height*scale;
        // Align the torso with the paper instead of fading it through the source's transparent padding.
        const top=paperEdge?Math.max(0,canvas.height-opaqueBottom(art.canvas)*scale):0;
        ctx.drawImage(art.canvas,(canvas.width-width)/2,top,width,height);
        mount.dataset.source=art.source??(speaker==='boss'?'world-avatar':'character-sheet');
        mount.dataset.model=art.id;
        if(slot||prepared)mount.dataset.resolvedSlot=art.slot??slot??'default';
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
    images.clear();
    renderer?.dispose();
  }};
}
