import { writeFile } from 'node:fs/promises';
import { buildWalkingNetwork } from '../neighborhood-preview/safe-guidance.mjs';
import { encodeWalkingNetwork } from '../neighborhood-preview/walking-network-codec.mjs';

const graph=buildWalkingNetwork();
const out=new URL('../neighborhood-preview/osm-data/walking-network.json',import.meta.url);
const packed=Buffer.from(encodeWalkingNetwork(graph)).toString('base64');
await writeFile(out,JSON.stringify({count:graph.length,packed})+'\n');
console.log(`Wrote ${graph.length} walking points from the OSM snapshot.`);
