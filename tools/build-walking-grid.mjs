import { readFile,writeFile } from 'node:fs/promises';
import { buildCrossingLinks,buildWalkingGrid,columns,packGrid,rows,unpackGrid } from '../neighborhood-preview/walking-grid-map.mjs';

const file=new URL('../neighborhood-preview/osm-data/walking-grid.json',import.meta.url);
const encode=data=>Buffer.from(packGrid(data)).toString('base64');
const result=process.argv.includes('--crossings-only')?JSON.parse(await readFile(file,'utf8')):null;
const {cells,edges,links}=result?{...result,links:buildCrossingLinks(unpackGrid(result.cells))}:buildWalkingGrid();
await writeFile(file,JSON.stringify({cells:result?cells:encode(cells),edges:result?edges:encode(edges),links})+'\n');
console.log(`${columns} × ${rows} cells, ${links.length} crossings (${links.filter(link=>link[2]<0).length} curb-to-curb).`);
