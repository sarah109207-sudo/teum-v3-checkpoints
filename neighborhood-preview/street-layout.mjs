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

export const streetLayout=osm.roads.flatMap(([kind,width,grade,line,use])=>{
  const way={kind,width,grade,line,...use};
  if (way.segregated&&way.walk&&way.ride) return [
    {...way, width:width*.50, line:parallel(line,width*.25),walk:false},
    {...way, kind:'footway', surface:'sidewalk',width:width*.50,line:parallel(line,-width*.25),ride:false},
  ];
  const cycle=side=>use.cycles?.includes(side);
  return [way,
    ...(use.cycles||[]).map(side=>({kind:'cycleway',surface:'edge-cycle',width:roadsideWidth,grade,walk:false,ride:true,
      line:parallel(line,(width/2+roadsideWidth/2)*side)})),
    ...(use.sidewalks||[]).map(side=>({kind:'footway',surface:'sidewalk',width:roadsideWidth,grade,walk:true,ride:false,
      line:parallel(line,(width/2+roadsideWidth*(cycle(side)?1.5:.5))*side)})),
  ];
});

export const vehicleKind=kind=>['trunk','primary','secondary','tertiary','residential','unclassified','service','living_street'].includes(kind);
