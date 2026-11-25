import assets from 'teum-character-assets';
import { portraitStage } from './dialogue-portrait.mjs';
import { patrolAppearance } from './patrol-scene.mjs';
import { points } from './town.mjs';

const names={grandma:'버스 할머니',elder:'동네 어르신',youngWoman:'지나가는 학생',youngMan:'동네 청년',
  girl:'어린이 · 여학생',boy:'어린이 · 남학생',classmate:'같은 과 동기'};
const cast=[
  ...Object.entries(points).filter(([,point])=>point.type==='npc').map(([id,point])=>[id,point.name,point]),
  ...Object.keys(assets.cast.figures).filter(id=>!points[id]&&!id.startsWith('sheet-')).map(id=>[id,names[id]??id]),
  ['patrol','도보 순찰 경찰',patrolAppearance],
];
const gallery=document.querySelector('#cast');
const studio=portraitStage();

for(const [id,name,appearance] of cast) {
  const tile=document.createElement('article');
  tile.dataset.npc=id;
  const mount=document.createElement('div');
  mount.className='dialogue-portrait';
  const canvas=document.createElement('canvas');
  canvas.width=224;canvas.height=284;
  const replacement=document.createElement('img');
  replacement.hidden=true;replacement.alt='';
  mount.append(canvas,replacement);
  const heading=document.createElement('h2');
  heading.textContent=name;
  tile.append(mount,heading);
  gallery.append(tile);
  studio.attach(mount,{},id,'neutral',appearance);
  await studio.ready();
  studio.draw(1200,false);
}

studio.dispose();
document.documentElement.dataset.ready='true';
