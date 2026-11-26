import { readFile } from 'node:fs/promises';

export async function existingRoomSource({
  items='../content/room-items.json',chapter='./chapter.mjs',
}={}) {
  const files=['sample.js','art.js'].map(name=>readFile(new URL('../src/'+name,import.meta.url),'utf8'));
  return `import roomItems from ${JSON.stringify(items)};
import { coats, faces } from ${JSON.stringify(chapter)};
let game;
const ui = {roomDiff:{added:[],removed:[]}};
const outfits = Object.fromEntries(Object.entries(coats).map(([id,color])=>[id,[id,color]]));
${(await Promise.all(files)).join('\n')}
export function drawRoom(state, data, future=false) { game=state; return room(future,data); }`;
}
