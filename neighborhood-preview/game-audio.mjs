const key='teum.sound.v1';
export const soundDefaults=Object.freeze({enabled:true,master:50,effects:70,town:30,music:20});
export const soundChannels=Object.freeze({effects:'효과음',town:'동네 소리',music:'음악'});
export const soundRange=30;
export const sirenDuration=2400;
const repeatWindow=.5;
const cues=[
  [196,246.94,329.63],[174.61,220,293.66],[164.81,207.65,246.94],[146.83,196,261.63],
];

export function townVolume(meters) {
  return (1-Math.min(Math.max(0,meters),soundRange)/soundRange)**2;
}

export function carEnforcement(project,now) {
  return project&&now>=project.start&&now-project.start<sirenDuration?project.id:null;
}

function percent(value,fallback) {
  return Number.isFinite(value)?Math.round(Math.min(100,Math.max(0,value))):fallback;
}

export function readSoundSettings(storage) {
  let saved;
  try {saved=JSON.parse(storage?.getItem(key));}catch { /* A malformed preference is reset. */ }
  return {
    enabled:typeof saved?.enabled==='boolean'?saved.enabled:soundDefaults.enabled,
    master:soundDefaults.master,
    ...Object.fromEntries(Object.keys(soundChannels).map(channel=>[channel,percent(saved?.[channel],soundDefaults[channel])])),
  };
}

export function createGameAudio(storage,Audio=globalThis.AudioContext??globalThis.webkitAudioContext) {
  let settings=readSoundSettings(storage);
  let context,master,outputs,loops,noise,background=false,ducked=false,started=false,resuming;
  let scheduledMusic=0,musicBeat=0,hornOutput,sirenId=null;
  let worldLevels={engine:0,siren:0};
  const active=new Set(),lastEffect=new Map(),targets=new WeakMap(),plays={};

  function setGain(node,value,settle=.07) {
    if(Math.abs((targets.get(node)??-1)-value)<.0001)return;
    const now=context.currentTime;
    targets.set(node,value);node.gain.cancelScheduledValues(now);
    if(settle)node.gain.setTargetAtTime(value,now,settle);
    else node.gain.setValueAtTime(value,now);
  }

  function mix() {
    if(!context)return;
    setGain(master,settings.enabled&&!background?settings.master/100:0,0);
    for(const channel of Object.keys(outputs))
      setGain(outputs[channel],settings[channel]/100*(channel==='town'&&ducked?.5:1));
  }

  function unlock() {
    if(!Audio||background||!settings.enabled)return;
    try {
      if(!context) {
        context=new Audio();
        master=context.createGain();
        outputs=Object.fromEntries(Object.keys(soundChannels).map(channel=>[channel,context.createGain()]));
        for(const output of Object.values(outputs))output.connect(master);
        master.connect(context.destination);
        mix();
      }
      started=true;
      if(context.state!=='running'&&context.state!=='closed'&&!resuming)
        resuming=Promise.resolve(context.resume()).catch(()=>{}).finally(()=>{
          resuming=null;
          if(background&&context.state==='running')context.suspend().catch(()=>{});
        });
    } catch { /* Browsers may decline audio, even after a gesture. */ }
  }

  function stopVoices() {
    for(const voice of active)voice.stop(context.currentTime);
    active.clear();
    lastEffect.clear();
    if(loops)for(const {level} of Object.values(loops))setGain(level,0,0);
    sirenId=null;
    worldLevels={engine:0,siren:0};
    scheduledMusic=0;
    hornOutput=null;
  }

  function backgrounded(value) {
    if(value===background)return;
    background=value;mix();
    if(!context)return;
    if(background) {
      stopVoices();
      context.suspend().then(()=>{if(started&&!background)unlock();}).catch(()=>{});
    } else if(started)unlock();
  }

  function store(next) {
    settings=next;
    try {storage?.setItem(key,JSON.stringify(settings));}catch { /* Changes still apply to this session. */ }
    mix();
  }

  function toggle() {
    store({...settings,enabled:!settings.enabled});
    if(settings.enabled)unlock();
    else if(context)stopVoices();
  }

  function setVolume(channel,value) {
    if(!Object.hasOwn(soundChannels,channel))return;
    store({...settings,[channel]:percent(value,settings[channel])});
  }

  function duck(value) {
    if(value===ducked)return;
    ducked=value;mix();
  }

  const audible=channel=>context?.state==='running'&&!background&&settings.enabled&&settings[channel]>0;

  function noiseBuffer() {
    if(!noise) {
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*1.25),context.sampleRate);
      const samples=noise.getChannelData(0);
      let seed=1739;
      for(let i=0;i<samples.length;i++) {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        samples[i]=seed/2147483648-1;
      }
    }
    return noise;
  }

  function startVoice(source,nodes,at,end) {
    active.add(source);
    source.onended=()=>{
      active.delete(source);
      source.disconnect();
      for(const node of nodes)node.disconnect();
    };
    source.start(at);source.stop(end);
  }

  function tone(hz,type,at,length,peak,output,{attack=.012,end=hz}={}) {
    const source=context.createOscillator(),level=context.createGain();
    source.type=type;
    source.frequency.setValueAtTime(hz,at);
    if(end!==hz)source.frequency.exponentialRampToValueAtTime(end,at+length*.82);
    level.gain.setValueAtTime(.0001,at);
    level.gain.linearRampToValueAtTime(peak,at+attack);
    level.gain.exponentialRampToValueAtTime(.0001,at+length);
    source.connect(level).connect(output);
    startVoice(source,[level],at,at+length+.005);
  }

  function effect(id,channel,play) {
    if(!audible(channel))return false;
    const now=context.currentTime;
    if(now-(lastEffect.get(id)??-Infinity)<repeatWindow)return false;
    lastEffect.set(id,now);plays[id]=(plays[id]??0)+1;
    play(now,outputs[channel]);
    return true;
  }

  function keyChime() {
    return effect('reality-key','effects',(now,output)=>{
      [523.25,659.25,880].forEach((hz,i)=>tone(hz,'sine',now+i*.072,.19,.045,output));
    });
  }

  function cut(index) {
    const hz=index===0?115:index===2?88:190;
    return effect('opening-'+index,'effects',(now,output)=>tone(hz,index===2?'triangle':'sine',now,.22,.023,output,{end:hz*.7}));
  }

  function noisyHit(at,length,frequency,peak,output,q=.88) {
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),level=context.createGain();
    source.buffer=noiseBuffer();filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=q;
    level.gain.setValueAtTime(peak,at);
    level.gain.exponentialRampToValueAtTime(.0001,at+length);
    source.connect(filter).connect(level).connect(output);
    startVoice(source,[filter,level],at,at+length);
  }

  function rebuttalImpact() {
    return effect('rebuttal-impact','effects',(now,output)=>{
      tone(123,'sine',now,.26,.22,output,{attack:.010,end:42});
      noisyHit(now,.11,560,.13,output);
    });
  }

  function rebuttalGlass() {
    return effect('rebuttal-glass','effects',(now,output)=>{
      noisyHit(now,.18,4280,.14,output,1.4);
      [1800,3190,4910].forEach((hz,i)=>tone(hz,'sine',now+i*.022,.14+i*.017,.042/(1+i*.33),output,{attack:.003,end:hz*.9}));
    });
  }

  function step(cue) {
    return effect('footstep','effects',(now,output)=>noisyHit(now,cue.duration,cue.frequency,.028,output));
  }

  function horn(distance,id) {
    const level=townVolume(distance);
    return level>0&&effect('horn','town',(now,output)=>{
      const spatial=context.createGain();
      spatial.gain.value=level;spatial.connect(output);
      const expiry=now+.28;
      hornOutput={spatial,id,expiry};
      const source=context.createOscillator(),second=context.createOscillator(),envelope=context.createGain();
      source.type=second.type='triangle';source.frequency.value=345;second.frequency.value=415;
      envelope.gain.setValueAtTime(.0001,now);
      envelope.gain.linearRampToValueAtTime(.063,now+.027);
      envelope.gain.exponentialRampToValueAtTime(.0001,expiry);
      source.connect(envelope);second.connect(envelope);envelope.connect(spatial);
      startVoice(source,[envelope,spatial],now,expiry);
      startVoice(second,[],now,expiry);
    });
  }

  function followHorn(distance=Infinity,id) {
    if(!hornOutput||context.currentTime>=hornOutput.expiry)return;
    const level=id===hornOutput.id?townVolume(distance):0;
    setGain(hornOutput.spatial,level,level?.012:0);
  }

  function engineLoop(type,hz,filterType,cutoff) {
    const source=type==='noise'?context.createBufferSource():context.createOscillator();
    if(type==='noise'){source.buffer=noiseBuffer();source.loop=true;}
    else {source.type=type;source.frequency.value=hz;}
    const filter=context.createBiquadFilter(),level=context.createGain();
    level.gain.value=0;filter.type=filterType;filter.frequency.value=cutoff;filter.Q.value=.5;
    source.connect(filter).connect(level).connect(outputs.town);source.start();
    return {source,level};
  }

  function world({outside=false,vehicle=Infinity,people=0,siren=null}={}) {
    if(!context)return;
    const playing=audible('town')&&outside;
    if(!loops&&playing)loops={
      engine:engineLoop('triangle',43,'lowpass',185),
      wind:engineLoop('noise',0,'lowpass',410),
      people:engineLoop('noise',0,'bandpass',764),
      siren:engineLoop('triangle',520,'lowpass',1130),
    };
    const nextSiren=playing&&siren&&townVolume(siren.distance)>0?siren.id:null;
    if(nextSiren&&nextSiren!==sirenId)plays.siren=(plays.siren??0)+1;
    sirenId=nextSiren;
    worldLevels={engine:playing?townVolume(vehicle):0,siren:sirenId?townVolume(siren.distance):0};
    if(!loops)return;
    setGain(loops.engine.level,.028*worldLevels.engine,worldLevels.engine?.07:0);
    setGain(loops.wind.level,playing?.015:0);
    setGain(loops.people.level,playing?Math.min(3,people)*.007:0);
    setGain(loops.siren.level,.068*worldLevels.siren,worldLevels.siren?.035:0);
    if(sirenId)loops.siren.source.frequency.setTargetAtTime(680+192*Math.sin(siren.elapsed*Math.PI/590),context.currentTime,.032);
  }

  function music(play) {
    if(!play||!audible('music'))return;
    const now=context.currentTime;
    if(scheduledMusic>now+.12)return;
    const at=Math.max(now+.018,scheduledMusic);
    const notes=cues[musicBeat++%cues.length];
    notes.forEach((note,i)=>tone(note,'sine',at+i*.16,3.65,.010,outputs.music,{attack:.48}));
    scheduledMusic=at+3.8;
  }

  return {settings:()=>settings,unlock,backgrounded,toggle,setVolume,duck,keyChime,cut,rebuttalImpact,rebuttalGlass,step,horn,followHorn,world,music,
    inspect:()=>({settings,state:context?.state??'waiting',background,ducked,plays:{...plays},levels:{...worldLevels},sirenId,
      mixedTown:settings.enabled&&!background?settings.town/100*(ducked?.5:1):0}),
  };
}
