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
