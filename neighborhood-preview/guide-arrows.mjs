import * as T from 'three';
import { osm } from './osm-navigation.mjs';
import { groundHeight } from './town.mjs';

const spacing=5*osm.scale,reach=30*osm.scale;
const arrow=new T.Shape();
arrow.moveTo(-.075,-.18);arrow.lineTo(.075,-.18);arrow.lineTo(.075,.025);
arrow.lineTo(.16,.025);arrow.lineTo(0,.22);arrow.lineTo(-.16,.025);arrow.lineTo(-.075,.025);arrow.closePath();

export function groundGuide(scene,{scale=1}={}) {
  const group=new T.Group(),geometry=new T.ShapeGeometry(arrow);
  const core=new T.MeshBasicMaterial({color:'#fff3b3',side:T.DoubleSide,fog:false});
  const edge=new T.MeshBasicMaterial({color:'#5eb9a4',side:T.DoubleSide,fog:false});
  scene.add(group);
  const arrows=Array.from({length:6},()=>{
    const mark=new T.Group();
    mark.scale.setScalar(scale);
    const rim=new T.Mesh(geometry,edge),tip=new T.Mesh(geometry,core);
    rim.scale.setScalar(1.34);rim.rotation.x=tip.rotation.x=Math.PI/2;
    rim.renderOrder=5;tip.renderOrder=6;tip.position.y=.012;
    mark.add(rim,tip);group.add(mark);return mark;
  });
  let lastPath,line=[];
  return (path,origin,point,hidden)=>{
    group.visible=!hidden&&!!path?.length;
    if(!group.visible)return 0;
    if(path!==lastPath) {
      lastPath=path;let at=origin,offset=0;line=[];
      for(const end of path) {
        const dx=end.x-at.x,dz=end.z-at.z,length=Math.hypot(dx,dz);
        if(length>.001) {line.push({x:at.x,z:at.z,dx:dx/length,dz:dz/length,length,offset});offset+=length;}
        at=end;
      }
    }
    let progress=0,nearest=Infinity;
    for(const part of line) {
      const dx=point.x-part.x,dz=point.z-part.z;
      const u=Math.min(part.length,Math.max(0,dx*part.dx+dz*part.dz));
      const distance=Math.hypot(dx-part.dx*u,dz-part.dz*u);
      if(distance<nearest){nearest=distance;progress=part.offset+u;}
    }
    let count=0;
    for(const [index,mark] of arrows.entries()) {
      const at=progress+(index+1)*spacing;
      const part=at<=progress+reach&&line.find(piece=>piece.offset+piece.length>=at);
      mark.visible=!!part;
      if(!part)continue;
      const along=at-part.offset,x=part.x+part.dx*along,z=part.z+part.dz*along;
      mark.position.set(x,groundHeight(x,z)+.092,z);
      mark.rotation.y=Math.atan2(part.dx,part.dz);count++;
    }
    return count;
  };
}
