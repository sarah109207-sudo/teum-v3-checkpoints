import assert from 'node:assert/strict';
import test from 'node:test';
import { storyScreenEpisode } from './story-screen.mjs';

test('housing notices, wall scenes and endings use the world-blocking story screen',()=>{
  const panel={kind:'housing-rent-story'};
  for(const scene of ['chapter-two','investigate','document','round','check','choose','second-end','chapter-three',
    'notice','brief','work','work-calendar','bounce','reasons','actions','write','posted','missed','ending','benefits','participate']) {
    assert.equal(storyScreenEpisode(panel,{housingRent:{scene}}),'housing',scene);
  }
  assert.equal(storyScreenEpisode(panel,{housingRent:{scene:'done'}}),null);
});

test('result screens hold the world lock behind an opened phone and release it on return',()=>{
  const health={kind:'health-episode'};
  const card={kind:'card',back:{kind:'phone',back:health}};
  assert.equal(storyScreenEpisode(card,{health:{phase:'outcome'}}),'health');
  assert.equal(storyScreenEpisode(health,{health:{phase:'handoff'}}),'health');
  assert.equal(storyScreenEpisode(health,{health:{phase:'room'}}),null);
  assert.equal(storyScreenEpisode({kind:'wall-story'},{chapterThree:{scene:'receipt'}}),'semester');
  assert.equal(storyScreenEpisode(null,{health:{phase:'outcome'}}),null);
});
