import assert from 'node:assert/strict';
import test from 'node:test';
import {futurePhoneOrigin,futurePhoneStatus,isFuturePhonePanel,isPhoneDismissSwipe} from './future-phone-shell.mjs';

test('future apps and their child screens share a shell and return to the original story panel',()=>{
  const story={kind:'settlement-scene'};
  const home={kind:'phone',tab:'future',back:story};
  const settings={kind:'player-settings',back:home};
  const screens=[home,settings,{kind:'play-guide',back:settings},{kind:'counter-ticket',back:home},
    {kind:'phone',tab:'dex',back:home},{kind:'c3-phone',back:story}];
  for(const screen of screens){
    assert(isFuturePhonePanel(screen));
    assert.equal(futurePhoneOrigin(screen),story);
  }
  assert(!isFuturePhonePanel({kind:'phone',tab:'messages',back:home}));
  assert(!isFuturePhonePanel({kind:'phone',tab:'dex'}));
  assert.equal(futurePhoneOrigin({kind:'phone',tab:'future'}),null);
});

test('future phone exposes live status and only dismisses for a deliberate downward swipe',()=>{
  const status=futurePhoneStatus({charge:2,capacity:5});
  assert.match(status,/<time data-future-phone-time[^>]*>\d{2}:\d{2}<\/time>/);
  assert.match(status,/--charge:40%/);
  assert.match(status,/data-action="future-phone-close">닫기<\/button>/);
  assert(isPhoneDismissSwipe(7,66));
  assert(!isPhoneDismissSwipe(0,65));
  assert(!isPhoneDismissSwipe(80,90));
  assert(!isPhoneDismissSwipe(1,-90));
});
