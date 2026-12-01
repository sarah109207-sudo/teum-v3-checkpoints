import assert from 'node:assert/strict';
import test from 'node:test';
import { carEnforcement,createGameAudio,readSoundSettings,sirenDuration,soundDefaults,townVolume } from './game-audio.mjs';

function local() {
  const data=new Map();
  return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
}

test('sound preferences default to quiet layers and persist independently of a game save',()=>{
  const storage=local(),audio=createGameAudio(storage);
  assert.deepEqual(audio.settings(),soundDefaults);
  audio.setVolume('town',42);
  audio.setVolume('music',-1);
  audio.setVolume('effects',NaN);
  audio.toggle();
  assert.deepEqual(readSoundSettings(storage),{...soundDefaults,enabled:false,town:42,music:0});
  storage.setItem('teum.sound.v1','{');
  assert.deepEqual(readSoundSettings(storage),soundDefaults);
});

test('traffic sound drops with distance and cuts off at 30 m',()=>{
  assert.equal(townVolume(0),1);
  assert.equal(townVolume(15),.25);
  assert(townVolume(20)>townVolume(29));
  assert.equal(townVolume(30),0);
  assert.equal(townVolume(Infinity),0);
});

test('only the detecting car can have a 2.4 second enforcement signal',()=>{
  const event={id:'campus-car',start:720};
  assert.equal(carEnforcement(null,800),null);
  assert.equal(carEnforcement(event,719),null);
  assert.equal(carEnforcement(event,720),'campus-car');
  assert.equal(carEnforcement(event,720+sirenDuration-1),'campus-car');
  assert.equal(carEnforcement(event,720+sirenDuration),null);
});

test('rebuttal synthesizes two effects only after activation and respects the saved effects slider and mute',async()=>{
  const parameter=()=>({cancelScheduledValues(){},setTargetAtTime(){},setValueAtTime(){},
    linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({frequency:parameter(),gain:parameter(),Q:{},connect(other){return other;},disconnect(){},start(){},stop(){}});
  class Audio {
    state='suspended';currentTime=0;sampleRate=1000;destination={};
    createGain=node;createBufferSource=node;createBiquadFilter=node;createOscillator=node;
    createBuffer(){return {getChannelData:()=>new Float32Array(this.sampleRate)};}
    async resume(){this.state='running';}
    async suspend(){this.state='suspended';}
  }
  const audio=createGameAudio(local(),Audio);
  assert.equal(audio.rebuttalImpact(),false);assert.equal(audio.rebuttalGlass(),false);
  audio.unlock();
  assert.equal(audio.rebuttalImpact(),true);assert.equal(audio.rebuttalGlass(),true);
  assert.equal(audio.rebuttalGlass(),false);
  audio.setVolume('effects',0);
  assert.equal(audio.rebuttalImpact(),false);
  await Promise.resolve();
  audio.toggle();
  assert.equal(audio.rebuttalGlass(),false);
  assert.deepEqual(audio.inspect().plays,{'rebuttal-impact':1,'rebuttal-glass':1});
});