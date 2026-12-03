const housingScenes=new Set(['notice','brief','bounce','reasons','actions','write','missed','ending','benefits','participate']);
const semesterScenes=new Set(['job-wall','rent-message','rent-brief','rent-wall','reasons','actions','portal','write','posted',
  'receipt','lessons','cards','benefits','participate','makers']);
const healthScenes=new Set(['outcome','handoff']);

export function storyScreenEpisode(panel,game) {
  for(let current=panel;current;current=current.back) {
    if(current.kind==='housing-rent-story'&&housingScenes.has(game?.housingRent?.scene))return 'housing';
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
