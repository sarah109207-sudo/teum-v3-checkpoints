import * as T from 'three';
import { filteredCanvasTexture } from './scene-texture.mjs';
import { block, clay, group, object, oval } from './model.mjs';
import { story, threeYearsLater } from './story-state.mjs';

const phoneWidth=.186,phoneHeight=.352;
const screenWidth=.162,screenHeight=.315;
const screenW=432,screenH=840;
const ease=t=>t*t*(3-2*t);
const palette={card:'#9e7550',edge:'#c69b69',inside:'#72533d',tape:'#debb87',
  sweater:'#6e8d8e',linen:'#cbc3b2',skin:'#edbe9f'};

function movingBox(parent,x,z,width,depth,height) {
  const box=group(parent,x,0,z);
  const board=clay(palette.card),edge=clay(palette.edge),inside=clay(palette.inside);
  block(box,inside,[width,.055,depth],[0,.047,0],.014);
  for(const side of [-1,1]) {
    block(box,board,[width,height,.039],[0,height/2,side*depth/2],.013);
    block(box,board,[.039,height,depth],[side*width/2,height/2,0],.013);
    block(box,edge,[width,.026,.052],[0,height,side*depth/2],.010);
  }
  const flaps=[-1,1].map(side=>{
    const lid=group(box,0,height,side*depth/2);
    block(lid,edge,[width,.025,depth*.48],[0,0,-side*depth*.24],.010);
    block(lid,clay(palette.tape),[width*.34,.005,.056],[width*.17,.014,-side*depth*.42],.002);
    return lid;
  });
  block(box,clay('#e7d4af'),[width*.29,height*.27,.007],[-width*.18,height*.55,depth/2+.021],.006);
  for(let i=0;i<2;i++)block(box,clay('#a27557'),[width*(.17-i*.04),.009,.006],[-width*.190,height*(.60-i*.09),depth/2+.027],.002);
  return {box,open:amount=>flaps.forEach((lid,i)=>{lid.rotation.x=(i===0?1:-1)*amount;})};
}

function foldedCloth(parent,color,position,size) {
  const cloth=group(parent,...position),material=clay(color);
  block(cloth,material,size,[0,0,0],.045);
  for(const side of [-1,1]) {
    oval(cloth,material,[size[0]*.31,.021,size[2]*.48],[side*size[0]*.15,size[1]*.52,0]);
  }
  return cloth;
}

function hand(parent,side,skin,sleeve) {
  const rig=group(parent);
  const cuff=oval(rig,sleeve,[.044,.133,.038],[0,-.137,-.018]);cuff.rotation.z=-side*.15;
  oval(rig,sleeve,[.038,.050,.042],[0,-.059,-.007]);
  oval(rig,skin,[.033,.054,.030],[0,-.012,.003]);
  for(let finger=0;finger<4;finger++) {
    const digit=oval(rig,skin,[.010,.027-finger*.003,.013],[side*(-.025+finger*.014),.038-finger*.005,.008]);
    digit.rotation.z=side*(.17+finger*.05);
  }
  const thumb=oval(rig,skin,[.015,.037,.017],[-side*.033,-.002,.016]);
  thumb.rotation.z=-side*.55;
  return rig;
}

function textureCanvas() {
  const canvas=document.createElement('canvas');
  canvas.width=screenW;canvas.height=screenH;
  const texture=filteredCanvasTexture(canvas);
  return {ctx:canvas.getContext('2d'),texture};
}

function wrapText(ctx,value,x,y,max,lineHeight,lines=Infinity) {
  let row='',count=0;
  for(const char of String(value)) {
    if(char==='\n'||ctx.measureText(row+char).width>max) {
      ctx.fillText(row,x,y);
      count++;y+=lineHeight;row=char==='\n'?'':char;
      if(count>=lines)return;
    } else row+=char;
  }
  if(row)ctx.fillText(row,x,y);
}

function screenPainter(date) {
  const {ctx,texture}=textureCanvas();
  const futureDate=threeYearsLater(date).replaceAll('-','.');
  let previous='';
  function lock(now=false) {
    const lit=ctx.createLinearGradient(0,0,screenW,screenH);
    lit.addColorStop(0,now?'#8e7c6f':'#223d55');
    lit.addColorStop(.68,now?'#5e645d':'#142638');
    lit.addColorStop(1,now?'#3e5a58':'#111b2c');
    ctx.fillStyle=lit;ctx.fillRect(0,0,screenW,screenH);
    ctx.textAlign='left';ctx.fillStyle='#dde8e4';ctx.font='700 23px sans-serif';
    ctx.fillText('세종',28,50);
    ctx.textAlign='right';ctx.fillStyle=now?'#edf1df':'#ffc4a3';ctx.fillText(now?'82%':'3%',402,50);
    ctx.textAlign='center';ctx.fillStyle='#f4f0e6';ctx.font='700 105px sans-serif';ctx.fillText('21:36',216,257);
    ctx.fillStyle='#c7dedb';ctx.font='700 32px sans-serif';ctx.fillText(now?date.replaceAll('-','.'):futureDate,216,311);
    ctx.strokeStyle=now?'#e0e1c793':'#88d3d780';ctx.lineWidth=3;
    for(const radius of [24,37]){ctx.beginPath();ctx.arc(216,716,radius,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle='#c5d5d6';ctx.font='700 19px sans-serif';ctx.fillText('지문 인식',216,780);
  }
  function cracks() {
    ctx.strokeStyle='#dceafe8f';ctx.lineWidth=2;
    for(const line of [[[432,270],[339,315],[289,378],[245,407]],[[339,315],[319,254],[271,219]],
        [[289,378],[341,425],[352,507]],[[0,666],[57,623],[73,557]],[[57,623],[110,655],[165,668]]]) {
      ctx.beginPath();line.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
    }
  }
  function notices(count) {
    ctx.textAlign='left';
    story.opening.notifications.slice(0,count).forEach((notice,index)=>{
      const y=362+index*106;
      ctx.fillStyle='#1d344a';ctx.beginPath();ctx.roundRect(14,y,404,94,12);ctx.fill();
      ctx.fillStyle=['#e5bc95','#bcdfd3','#ddc6d9','#b8cfea'][index];ctx.font='750 22px sans-serif';
      ctx.fillText(notice.app,28,y+27);
      ctx.fillStyle='#ecf0eb';ctx.font='600 21px sans-serif';
      wrapText(ctx,notice.text,28,y+55,374,23,2);
    });
  }
  function memo(count) {
    const text=story.opening.memo;
    ctx.fillStyle='#1f3545';ctx.fillRect(0,0,screenW,screenH);
    ctx.fillStyle='#eedbc0';ctx.beginPath();ctx.roundRect(17,142,398,475,19);ctx.fill();
    ctx.fillStyle='#5f776c';ctx.font='700 24px sans-serif';ctx.fillText('메모',39,197);
    ctx.fillStyle='#292f35';ctx.font='800 34px sans-serif';ctx.fillText(text.title,39,251);
    ctx.font='600 28px sans-serif';
    wrapText(ctx,text.text.slice(0,count),39,319,354,43);
  }
  return {texture,paint(mode,step=0) {
    const key=mode+step;
    if(previous===key)return;
    previous=key;ctx.textAlign='left';
    if(mode==='memo')memo(step);
    else if(mode==='off') {ctx.fillStyle='#10151d';ctx.fillRect(0,0,screenW,screenH);}
    else {
      lock(mode==='present');
      if(mode==='notices')notices(step);
    }
    if(mode!=='present')cracks();
    texture.needsUpdate=true;
  }};
}

function clayPhone(parent,{paint,present=false,screenPlane}) {
  const phone=group(parent);
  const shell=clay(present?'#969894':'#3f555e'),edge=clay(present?'#c9ceba':'#687c7f');
  block(phone,shell,[phoneWidth,phoneHeight,.032],[0,0,0],.015);
  block(phone,edge,[phoneWidth-.005,phoneHeight-.005,.012],[0,0,.016],.006);
  block(phone,clay('#151e25'),[phoneWidth-.013,phoneHeight-.013,.007],[0,0,.025],.003);
  object(phone,screenPlane,new T.MeshBasicMaterial({map:paint.texture,toneMapped:false}),0,-.002,.030);
  block(phone,clay('#27363a'),[.053,.006,.004],[0,.165,.032],.002);
  block(phone,edge,[.005,.050,.010],[phoneWidth/2,.043,0],.002);
  if(!present)for(const [x,y] of [[-.087,-.117],[.086,.13],[.073,-.165]]) {
    const scuff=block(phone,edge,[.012,.004,.002],[x,y,.027],.001);scuff.rotation.z=y*5;
  }
  return phone;
}

const roomFrames=[
  [[.41,1.62,1.57],[.0,.26,.29],44],
  [[.42,1.53,1.54],[.0,.29,.29],43],
  [[.32,1.43,1.55],[.0,.31,.28],48],
  [[.23,.91,.89],[.045,.30,.28],39],
  [[.05,1.57,1.44],[0,1.10,-.55],44],
  [[.03,1.60,1.41],[0,1.12,-.55],43],
  [[-.02,1.57,1.39],[0,1.14,-.55],43],
  [[.04,1.61,1.36],[.05,1.12,-.54],43],
  [[.04,1.60,1.34],[.05,1.11,-.53],43],
  [[.02,1.56,1.43],[.02,1.12,-.57],43],
];

export function roomOpening(room,avatar,{date,outfit}) {
  const lighting=room.children.filter(child=>child.isLight).map(light=>[light,light.intensity,light.color.clone()]);
  for(const [light,intensity] of lighting) {
    light.intensity=intensity*(light.isHemisphereLight?.8:.67);
    light.color.lerp(new T.Color('#e2eafb'),.28);
  }
  const stage=group(room),boxes=group(stage);
  const active=movingBox(boxes,.0,.30,.79,.67,.33);
  const extra=movingBox(boxes,-.76,-.26,.52,.50,.42);
  const small=movingBox(boxes,.69,-.28,.45,.44,.26);
  extra.open(.15);small.open(.05);
  foldedCloth(active.box,palette.linen,[-.21,.117,.02],[.336,.09,.45]);
  const cover=foldedCloth(active.box,palette.sweater,[.145,.287,.06],[.384,.103,.49]);
  const bright=new T.PointLight('#8ceeed',.6,1.23,2);
  bright.position.set(.11,.39,.41);stage.add(bright);
  const trace=group(active.box,.12,.20,.015);
  trace.rotation.x=-Math.PI/2;trace.rotation.z=-.15;
  block(trace,clay('#334950'),[phoneWidth,phoneHeight,.032],[0,0,0],.015);
  block(trace,clay('#75c8c5',{emissive:'#72dfda',emissiveIntensity:.9}),[screenWidth,screenHeight,.007],[0,0,.024],.003);
  const skin=clay(palette.skin),sleeve=clay(outfit==='windbreaker'?'#466680':'#527470');
  const boxHands=[hand(stage,-1,skin,sleeve),hand(stage,1,skin,sleeve)];

  const camera=new T.PerspectiveCamera(43,1,.027,16);
  const held=group(stage),screenPlane=new T.PlaneGeometry(screenWidth,screenHeight);
  const future=screenPainter(date),present=screenPainter(date);
  present.paint('present');future.paint('lock');
  const old=clayPhone(held,{paint:future,screenPlane}),newPhone=clayPhone(held,{paint:present,present:true,screenPlane});
  for(const [phone,side] of [[old,-1],[newPhone,1]]) {
    const grip=hand(phone,side,skin,sleeve);grip.position.set(side*.097,-.138,-.030);
    grip.rotation.z=-side*.18;
  }
  const press=hand(old,1,skin,sleeve);
  const reflection=new T.WebGLRenderTarget(216,408,{depthBuffer:true});
  const mirror=object(old,screenPlane,new T.MeshBasicMaterial({map:reflection.texture,color:'#70818b',toneMapped:false}),0,-.002,.032);
  const reflectionCam=new T.PerspectiveCamera(48,216/408,.06,12);
  reflectionCam.position.set(1.45,1.64,1.60);
  reflectionCam.lookAt(.22,1.23,-1.56);
  let mirrored=false;
  const motion=new T.Vector3(),aim=new T.Vector3();

  function captureReflection(renderer) {
    stage.visible=false;avatar.visible=false;
    const prior=renderer.getRenderTarget();
    renderer.setRenderTarget(reflection);renderer.render(room,reflectionCam);renderer.setRenderTarget(prior);
    stage.visible=true;
    mirrored=true;
  }

  return {
    render(renderer,aspect,index,progress,still) {
      const t=still?(index===9?.97:.66):ease(T.MathUtils.clamp(progress,0,1));
      const [eye,to,fov]=roomFrames[index];
      const pull=index===9?ease(T.MathUtils.clamp((t-.25)/.53,0,1)):0;
      camera.fov=fov;
      camera.aspect=aspect;
      camera.position.set(...eye);
      camera.position.add(motion.set(t*(index<4?-.055:.025),t*-.035,t*-.16));
      camera.position.lerp(motion.set(.80,2.44,2.76),pull);
      aim.set(...to).lerp(motion.set(.00,1.14,-.41),pull);
      camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      active.open(index===0?0:index===1?2.46*t:2.46);
      cover.position.x=index===3?.145-.27*t:index>=4?-.16:.145;
      cover.position.y=index===3?.287+.265*Math.sin(t*Math.PI):.287;
      cover.rotation.z=index===3?.35*t:0;
      trace.visible=index===3;
      bright.intensity=index===2?.20+Math.sin(t*5)*.07:index===3?.43:0;
      for(const [i,rig] of boxHands.entries()) {
        const side=i?1:-1;
        rig.visible=index>0&&index<4;
        rig.position.set(side*(.26+t*.10),.43+t*.08,.57-t*.25);
        rig.rotation.set(-.66,0,side*.36);
      }
      held.visible=index>=4&&pull<.61;
      held.position.copy(camera.position);held.quaternion.copy(camera.quaternion);
      const pair=index===4,depth=pair?1.39:.71;
      old.position.set(pair?-.109:0,-.014-pull*.53,-depth);
      old.rotation.set(.024,pair?.11:-.05,pair?.11:.018);
      newPhone.visible=pair;newPhone.position.set(.113,-.033,-depth-.021);
      newPhone.rotation.set(.045,-.13,-.11);
      press.visible=index===6;
      press.position.set(.10-.10*t,-.158+.058*t,.075-.038*t);
      press.rotation.z=-.83;
      mirror.visible=index===9;
      if(index===7)future.paint('notices',Math.min(4,Math.floor(t*4.75)));
      else if(index===8&&t<.86)future.paint('memo',Math.floor(t*140));
      else if(index>=8)future.paint('off');
      else future.paint('lock');
      if(index===9&&!mirrored)captureReflection(renderer);
      avatar.visible=index===9&&pull>.40;
      if(avatar.visible) {
        avatar.position.set(.06,0,-.51);
        avatar.rotation.y=T.MathUtils.lerp(Math.PI-.12,.42,pull);
      }
      renderer.render(room,camera);
      return pull>.86?'third':'first';
    },
    dispose() {
      const materials=new Set();
      stage.traverse(child=>{if(child.isMesh)materials.add(child.material);});
      for(const material of materials)material.dispose();
      stage.removeFromParent();screenPlane.dispose();
      future.texture.dispose();present.texture.dispose();reflection.dispose();
      for(const [light,intensity,color] of lighting){light.intensity=intensity;light.color.copy(color);}
    },
  };
}
