const scale=1e6;
const signed=value=>((value<<1)^(value>>31))>>>0;
const unsigned=value=>(value>>>1)^-(value&1);

// The map samples and most of their neighbors are consecutive. Store their
// small differences so the precomputed network stays practical on phones.
export function encodeWalkingNetwork(rows) {
  const bytes=[];
  const put=value=>{
    while(value>127) {
      bytes.push((value&127)|128);
      value>>>=7;
    }
    bytes.push(value);
  };
  let x=0,z=0;
  for(const [id,[a,b,grade,links]] of rows.entries()) {
    const nextX=Math.round(a*scale),nextZ=Math.round(b*scale);
    put(signed(nextX-x));put(signed(nextZ-z));
    x=nextX;z=nextZ;
    put(signed(grade));put(links.length/2);
    for(let i=0;i<links.length;i+=2) {
      put(signed(links[i]-id));put(links[i+1]+1);
    }
  }
  return Uint8Array.from(bytes);
}

export function decodeWalkingNetwork({count,packed}) {
  const data=atob(packed);
  let offset=0,x=0,z=0;
  const get=()=>{
    let value=0,shift=0,byte;
    do {
      if(offset>=data.length||shift>=35)throw new Error('Invalid walking network data');
      byte=data.charCodeAt(offset++);
      value|=(byte&127)<<shift;
      shift+=7;
    } while(byte&128);
    return value>>>0;
  };
  return Array.from({length:count},(_,id)=>{
    x+=unsigned(get());z+=unsigned(get());
    const grade=unsigned(get()),n=get(),links=[];
    for(let i=0;i<n;i++)links.push(id+unsigned(get()),get()-1);
    return [x/scale,z/scale,grade,links];
  });
}
