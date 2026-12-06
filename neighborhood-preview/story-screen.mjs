const semesterScenes=new Set(['job-wall','rent-message','rent-brief','rent-wall','reasons','actions','portal','write','posted',
  'receipt','lessons','cards','benefits','participate','makers']);
const healthScenes=new Set(['outcome','handoff']);

export function storyScreenEpisode(panel,game,housingStory=false,chapterV2=false) {
  for(let current=panel;current;current=current.back) {
    if(current.kind==='housing-ch2-demo')return 'housing';
    if(current.kind==='housing-rent-story'&&game?.housingRent&&game.housingRent.scene!=='done')return 'housing';
    if(housingStory&&current.kind==='settlement-scene'&&!current.chapter&&
      (['receipt','ending'].includes(game?.depth?.settlement?.phase)||chapterV2&&['yuri','key-line'].includes(game?.depth?.settlement?.phase)))return 'housing';
    if(current.kind==='wall-story'&&semesterScenes.has(game?.chapterThree?.scene))return 'semester';
    if(current.kind==='health-episode'&&healthScenes.has(game?.health?.phase))return 'health';
  }
  return null;
}

export function storyScreenFrame(heading,content,actions) {
  return `<div class="story-screen-frame">
    ${heading}
    <div class="story-screen-scroll" role="region" aria-labelledby="panel-title" tabindex="0">${content}</div>
    <div class="story-screen-actions">${actions}</div>
  </div>`;
}
