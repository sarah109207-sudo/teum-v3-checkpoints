import { distance } from './osm-navigation.mjs';
import { terrainObstacle } from './terrain.mjs';
import { back, columns, inBounds, left, pointAt, rows, step } from './walking-grid-map.mjs';

const snapRadius=25*step; // 50 uncompressed OSM meters.
const point=({x,z})=>[x,z];
const xy=([x,z])=>({x,z});

export function walkingOrigin(start) {
  const at=point(start);
  if(inBounds(at)&&!terrainObstacle(...at))return {point:start,snapped:false};
  const [x,z]=at;
  const firstColumn=Math.max(0,Math.floor((x-snapRadius-left)/step));
  const lastColumn=Math.min(columns-1,Math.floor((x+snapRadius-left)/step));
  const firstRow=Math.max(0,Math.floor((z-snapRadius-back)/step));
  const lastRow=Math.min(rows-1,Math.floor((z+snapRadius-back)/step));
  let best=null,limit=snapRadius;
  for(let row=firstRow;row<=lastRow;row++)for(let column=firstColumn;column<=lastColumn;column++) {
    const candidate=pointAt(row*columns+column),gap=distance(at,candidate);
    if(gap>limit||!inBounds(candidate)||terrainObstacle(...candidate))continue;
    best=candidate;limit=gap;
  }
  return best?{point:xy(best),snapped:true}:null;
}
