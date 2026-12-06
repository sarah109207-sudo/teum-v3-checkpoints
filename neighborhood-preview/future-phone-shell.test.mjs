import assert from 'node:assert/strict';
import test from 'node:test';
import {futurePhoneStatus,isPhoneDismissSwipe,phoneMode,phoneOrigin,storyPhoneMode} from './future-phone-shell.mjs';

test('future apps and their child screens share a shell and return to the original story panel',()=>{
  const story={kind:'settlement-scene'};
  const home={kind:'phone',tab:'future',back:story};
  const settings={kind:'player-settings',back:home};
  const screens=[home,settings,{kind:'play-guide',back:settings},{kind:'counter-ticket',back:home},
    {kind:'phone',tab:'dex',back:home},{kind:'c3-phone',back:story}];
  for(const screen of screens){
    assert.equal(phoneMode(screen),'future');
    assert.equal(phoneOrigin(screen,()=>null),story);
  }
  assert.equal(phoneMode({kind:'phone',tab:'messages',back:home}),'present');
  assert.equal(phoneMode({kind:'phone',tab:'dex'}),'present');
  assert.equal(phoneOrigin({kind:'phone',tab:'future'},()=>null),null);
});

test('authored phones use the scene timeline while gameplay steps leave the handset',()=>{
  const health={kind:'health-episode',back:{kind:'phone',tab:'future'}};
  for(const phase of ['lock','message','journal','photo','handoff'])assert.equal(phoneMode(health,p=>storyPhoneMode(p,{healthPhase:phase})),'future');
  for(const phase of ['notice','interruption'])assert.equal(phoneMode(health,p=>storyPhoneMode(p,{healthPhase:phase})),'present');
  for(const phase of ['room','result-room','bench','checkup','outcome'])assert.equal(phoneMode(health,p=>storyPhoneMode(p,{healthPhase:phase})),null);
  const intro={kind:'settlement-intro'},mode=p=>storyPhoneMode(p,{settlementPhase:'lock'});
  assert.equal(phoneMode(intro,mode),'future');
  assert.equal(phoneOrigin({kind:'phone',tab:'future',back:intro},mode),intro);
});

test('future phone exposes live status and only dismisses for a deliberate downward swipe',()=>{
  const status=futurePhoneStatus({charge:2,capacity:5});
  assert.match(status,/<time data-future-phone-time[^>]*>\d{2}:\d{2}<\/time>/);
  assert.match(status,/--charge:3%/);
  assert.match(futurePhoneStatus({charge:5,capacity:5}),/aria-label="배터리 3%"/);
  assert.match(status,/data-action="future-phone-close">닫기<\/button>/);
  const present=futurePhoneStatus({charge:3,capacity:5,mode:'present',storyClock:'3:12'});
  assert.match(present,/지금 내 폰/);
  assert.match(present,/--charge:60%/);
  assert(isPhoneDismissSwipe(7,66));
  assert(!isPhoneDismissSwipe(0,65));
  assert(!isPhoneDismissSwipe(80,90));
  assert(!isPhoneDismissSwipe(1,-90));
});
