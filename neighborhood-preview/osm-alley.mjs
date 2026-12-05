import { onSegment } from './osm-navigation.mjs';
import { obstructionBetween, terrainStep } from './terrain.mjs';
import { alleyDistance, alleyPlaces, alleyStart } from './small-alley.mjs';

// Existing road centre lines in the offline OSM snapshot. Short spurs connect
// fictional episode entrances to the road without altering any OSM geometry.
const layouts={
  housing:{
    spine:[[-33.58,-1.49],[-32.84,-1.72],[-32.57,-.91],[-31.82,-.58],[-31.48,-.48],
      [-28.59,.33],[-25.65,.94],[-25.38,1],[-22.85,1.57],[-22.48,1.65],[-19.1,3.04],[-16.59,4.82]],
    sites:{
      gate:{join:0,facade:[-33.58,-1.85],door:[-33.58,-1.49]},
      cafe:{join:4,osmId:'1152878662',facade:[-31.58,2.94],door:[-31.47,2.55]},
      villa:{join:6,osmId:'1420199295',facade:[-25.74,4.165],door:[-25.63,3.74]},
      office:{join:8,osmId:'1342413715',facade:[-22.86,.375],door:[-22.85,.77]},
      center:{join:10,osmId:'1152878665',facade:[-19.05,4.85],door:[-19.05,4.38]},
    },
  },
  health:{
    spine:[[-39.1,-54.16],[-38.42,-53.64],[-37.85,-53.26],[-37.11,-52.76],
      [-35.34,-51.88],[-33.15,-50.79],[-32.35,-50.50],[-30.72,-49.90],[-28.56,-49.23],[-25.6,-49.04]],
    sites:{
      room:{join:6,osmId:'1075575118',facade:[-32.355,-53.055],door:[-32.35,-52.6]},
      bench:{join:8,facade:[-27.57,-47.82],door:[-27.57,-48.23],
        via:[[-28.77,-48.42],[-28.04,-48.30]]},
      clinic:{join:2,osmId:'1075575116',facade:[-37.7,-54.93],door:[-37.85,-54.54]},
      cafe:{join:4,osmId:'1557790400',facade:[-35.38,-50.14],door:[-35.32,-50.57]},
    },
  },
};

function path(points,width) {
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+alleyDistance(points[i-1],points[i]));
  return {points,lengths,width};
}

function pathSegments(line) {
  return line.points.slice(1).flatMap((b,i)=>line.lengths[i+1]>line.lengths[i]?
    [{a:line.points[i],b,line,offset:line.lengths[i],length:line.lengths[i+1]-line.lengths[i]}]:[]);
}

function makeAlley(episode,{spine,sites}) {
  const main=path(spine,1.06);
  const places=alleyPlaces[episode].map(site=>{
    const anchor=sites[site.id];
    const approach=path([spine[anchor.join],...(anchor.via??[]),anchor.door],.51);
    return {...site,...anchor,building:anchor.facade,approach};
  });
  const segments=[main,...places.map(site=>site.approach)].flatMap(pathSegments);
  // Doorways have a walkable apron up to the facade. Terrain collision still
  // stops the avatar at the actual wall, independently of the episode boundary.
  const walkableSegments=segments.concat(places.flatMap(({door,facade,approach})=>
    pathSegments(path([door,facade],approach.width))));
  const points=segments.flatMap(({a,b})=>[a,b]);
  const left=Math.min(...points.map(p=>p[0])),right=Math.max(...points.map(p=>p[0]));
  const first=Math.min(...points.map(p=>p[1])),last=Math.max(...points.map(p=>p[1]));
  return {main,places,segments,walkableSegments,left,right,first,last,center:[(left+right)/2,(first+last)/2]};
}

export const osmAlleys=Object.fromEntries(Object.entries(layouts).map(([id,layout])=>[id,makeAlley(id,layout)]));
export function osmAlleyStart(episode,chapter,origin) {
  return osmAlleys[episode].places.find(site=>site.id===alleyStart(episode,chapter,origin).id);
}

export function osmAlleyContains(area,point) {
  return area.walkableSegments.some(({a,b,line})=>alleyDistance(point,onSegment(point,a,b).point)<=line.width);
}

export function osmAlleyStep(area,point,dx,dz) {
  const next=[point[0]+dx,point[1]+dz];
  const wall=!osmAlleyContains(area,next);
  let destination=next;
  if(wall) {
    let low=0,high=1;
    for(let i=0;i<9;i++) {
      const t=(low+high)/2,probe=[point[0]+dx*t,point[1]+dz*t];
      if(osmAlleyContains(area,probe))low=t;
      else high=t;
    }
    destination=[point[0]+dx*low,point[1]+dz*low];
  }
  const result=terrainStep(...point,destination[0]-point[0],destination[1]-point[1]);
  return {position:[result.x,result.z],limited:wall&&!result.blocked};
}

function between(line,from,to,end) {
  const points=line.points.filter((_,i)=>line.lengths[i]>Math.min(from,to)+.001&&
    line.lengths[i]<Math.max(from,to)-.001);
  if(to<from)points.reverse();
  return [...points,end];
}

export function osmAlleyRoute(area,from,site) {
  if(alleyDistance(from,site.door)<.035)return [];
  let nearest;
  for(const segment of area.segments){
    const {point,t}=onSegment(from,segment.a,segment.b);
    const gap=alleyDistance(from,point);
    if(nearest&&gap>=nearest.gap||obstructionBetween(from,point))continue;
    nearest={point,gap,line:segment.line,offset:segment.offset+t*segment.length};
  }
  if(!nearest)return [];
  const {main,places}=area,{approach,door,join}=site;
  const {point,line,offset}=nearest;
  const goalOffset=approach.lengths.at(-1);
  let route=[point];
  if(line===approach)route.push(...between(line,offset,goalOffset,door));
  else {
    let roadOffset=offset;
    if(line!==main) {
      const departure=places.find(place=>place.approach===line);
      route.push(...between(line,offset,0,main.points[departure.join]));
      roadOffset=main.lengths[departure.join];
    }
    route.push(...between(main,roadOffset,main.lengths[join],main.points[join]),...approach.points.slice(1));
  }
  return route.filter((point,i)=>alleyDistance(point,route[i-1]??from)>.001);
}
