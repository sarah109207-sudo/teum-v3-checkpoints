import assets from 'teum-character-assets';
import { portraitSlot, portraitStage } from './dialogue-portrait.mjs';
import { points } from './town.mjs';

const names={grandma:'버스 할머니',elder:'동네 어르신',youngWoman:'지나가는 학생',youngMan:'동네 청년',
  girl:'어린이 · 여학생',boy:'어린이 · 남학생',classmate:'같은 과 동기'};
const cast=[
  ...Object.entries(points).filter(([,point])=>point.type==='npc').map(([id,point])=>[id,point.name]),
  ...Object.keys(assets.cast.figures).filter(id=>!points[id]&&!id.startsWith('sheet-')).map(id=>[id,names[id]??id]),
  ['patrol','도보 순찰 경찰'],
];
const gallery=document.querySelector('#cast');
const studio=portraitStage();

for(const [id,name] of cast) {
  const tile=document.createElement('article');
  tile.dataset.npc=id;
  const heading=document.createElement('h2');
  heading.textContent=name;
  tile.innerHTML=portraitSlot(id);
  tile.append(heading);
  gallery.append(tile);
}

await studio.show(gallery,{});
studio.dispose();
document.documentElement.dataset.ready='true';
