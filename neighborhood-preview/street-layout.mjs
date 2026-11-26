import osm from './osm-data/jochiwon.json' with {type:'json'};

export const roadsideWidth=.56;

function normal(a,b) {
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  return [-(b[1]-a[1])/length,(b[0]-a[0])/length];
}

function parallel(line,offset) {
  return line.map(([x,z],i)=>{
    const prior=i ? normal(line[i-1],line[i]) : null;
    const next=i<line.length-1 ? normal(line[i],line[i+1]) : null;
    const [a,b]=prior??next, [c,d]=next??prior;
    const scale=offset/Math.max(1,1+a*c+b*d);
    return [x+(a+c)*scale,z+(b+d)*scale];
  });
}

const localStreet=kind=>['residential','unclassified','service','living_street'].includes(kind);
const motorWays=osm.roads.filter(([kind,,grade])=>grade===0&&(localStreet(kind)||['primary','secondary','tertiary'].includes(kind)));
const surveyedCrossings=new Map(), crossingCell=value=>Math.floor(value/3);
for(const point of osm.crosswalks.flat()) {
  const id=crossingCell(point[0])+'/'+crossingCell(point[1]);
  if(!surveyedCrossings.has(id))surveyedCrossings.set(id,[]);
  surveyedCrossings.get(id).push(point);
}
function nearSurveyedCrossing(x,z,radius) {
  for(let a=crossingCell(x-radius);a<=crossingCell(x+radius);a++) {
    for(let b=crossingCell(z-radius);b<=crossingCell(z+radius);b++) {
      if(surveyedCrossings.get(a+'/'+b)?.some(c=>Math.hypot(c[0]-x,c[1]-z)<radius))return true;
    }
  }
  return false;
}
const branchesAt=(a,b)=>a[0]*b[0]+a[1]*b[1];
const joins=new Map();
for(const [kind,width,,line] of motorWays)for(let i=1;i<line.length;i++) {
  for(const [p,other] of [[line[i-1],line[i]],[line[i],line[i-1]]]) {
    const id=p.join('/');
    if(!joins.has(id))joins.set(id,[]);
    joins.get(id).push({kind,width,p,other});
  }
}
const localCrossings=[];
for(const branches of joins.values()) {
  if(branches.length<3)continue;
  const arms=[];
  for(const branch of branches) {
    const axis=normal(branch.p,branch.other);
    if(!arms.some(arm=>branchesAt(axis,arm.axis)>.90))arms.push({...branch,axis});
  }
  if(arms.length<3||!arms.some(({kind})=>localStreet(kind)))continue;
  for(const {kind,width,p,other,axis:[nx,nz]} of arms) {
    if(!arms.some(arm=>Math.abs(branchesAt(arm.axis,[nx,nz]))<.83))continue;
    const length=Math.hypot(other[0]-p[0],other[1]-p[1]);
    const corner=Math.max(...branches.map(b=>b.width))/2+.32;
    if(length<corner+.33)continue;
    const x=p[0]+nz*corner,z=p[1]-nx*corner,reach=width/2+roadsideWidth*.67;
    if(nearSurveyedCrossing(x,z,localStreet(kind)?1:2.4))continue;
    localCrossings.push({kind:'footway',surface:'crossing',grade:0,walk:true,ride:false,marked:true,simulated:true,width:.74,
      line:[[x-nx*reach,z-nz*reach],[x+nx*reach,z+nz*reach]]});
  }
}

// These short crossings close two breaks in the compressed station-side
// walking network. Their paint is part of the fictional gameplay layer.
for(const line of [
  [[123.19,125.33],[121.69,125.54]],
  [[117.97,151.04],[116.92,151.19]],
])localCrossings.push({kind:'footway',surface:'crossing',grade:0,walk:true,ride:false,
  marked:true,simulated:true,width:.80,line});

export const streetLayout=osm.roads.flatMap(([kind,width,grade,line,use])=>{
  const way={kind,width,grade,line,...use};
  if (way.segregated&&way.walk&&way.ride) return [
    {...way, width:width*.50, line:parallel(line,width*.25),walk:false},
    {...way, kind:'footway', surface:'sidewalk',width:width*.50,line:parallel(line,-width*.25),ride:false},
  ];
  const cycle=side=>use.cycles?.includes(side);
  const roadside=way.surface==='road'&&(localStreet(kind)||['primary','secondary','tertiary'].includes(kind));
  const sidewalks=use.sidewalks?.length?use.sidewalks:roadside?[-1,1]:[];
  return [way,
    ...(use.cycles||[]).map(side=>({kind:'cycleway',surface:'edge-cycle',width:roadsideWidth,grade,walk:false,ride:true,
      line:parallel(line,(width/2+roadsideWidth/2)*side)})),
    ...sidewalks.map(side=>({kind:'footway',surface:'sidewalk',width:roadsideWidth,grade,walk:true,ride:false,simulated:!use.sidewalks?.length,
      line:parallel(line,(grade!==0?width*.46:width/2+roadsideWidth*(cycle(side)?1.5:.5))*side)})),
  ];
}).concat(localCrossings);

export const vehicleKind=kind=>['trunk','primary','secondary','tertiary','residential','unclassified','service','living_street'].includes(kind);

// Guidance also needs a shoulder where OSM has no sidewalk for that side.
// The extra guide lines sit outside the travel lane and are never painted.
export const guidanceShoulders=osm.roads.flatMap(([kind,width,grade,line,use])=>{
  if(use.surface!=='road'||!vehicleKind(kind))return [];
  const sidewalks=use.sidewalks?.length?use.sidewalks:
    localStreet(kind)||['primary','secondary','tertiary'].includes(kind)?[-1,1]:[];
  return [-1,1].filter(side=>!sidewalks.includes(side)).map(side=>({
    line:parallel(line,(width*.5+.17+(use.cycles?.includes(side)?roadsideWidth:0))*side),
    grade,walk:true,
  }));
});
