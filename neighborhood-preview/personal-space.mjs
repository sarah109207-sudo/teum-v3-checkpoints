export const characterGap=.6;
const gapTolerance=.0004;
const angles=[Math.PI/8,-Math.PI/8,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2];

function clear(from,to,people) {
  const dx=to.x-from.x,dz=to.z-from.z,run=dx*dx+dz*dz;
  return people.every(person=>{
    const x=person.x-from.x,z=person.z-from.z;
    const start=Math.hypot(x,z),end=Math.hypot(person.x-to.x,person.z-to.z);
    if(start<characterGap-gapTolerance)return end>start+gapTolerance;
    const along=run?Math.min(1,Math.max(0,(x*dx+z*dz)/run)):0;
    return Math.hypot(x-dx*along,z-dz*along)>=characterGap-gapTolerance;
  });
}

export function personalStep(from,to,people,step,deflect=true) {
  if(!people.length||clear(from,to,people))return to;
  const dx=to.x-from.x,dz=to.z-from.z;
  if(deflect)for(const angle of angles) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const alternate=step(dx*c-dz*s,dx*s+dz*c);
    if(Math.hypot(alternate.x-from.x,alternate.z-from.z)>.0001&&clear(from,alternate,people))return alternate;
  }
  return {...to,x:from.x,z:from.z};
}

export function separateSpawn(from,people,step) {
  const other=people.find(person=>Math.hypot(person.x-from.x,person.z-from.z)<characterGap-gapTolerance);
  if(!other)return from;
  const heading=Math.atan2(from.z-other.z,from.x-other.x);
  for(const radius of [characterGap+.015,characterGap+.15,characterGap+.30])
    for(let index=0;index<16;index++) {
      const angle=heading+index*Math.PI/8;
      const x=other.x+Math.cos(angle)*radius,z=other.z+Math.sin(angle)*radius;
      const candidate=step(x-from.x,z-from.z);
      if(people.every(person=>Math.hypot(person.x-candidate.x,person.z-candidate.z)>=characterGap-gapTolerance))return candidate;
    }
  return from;
}
