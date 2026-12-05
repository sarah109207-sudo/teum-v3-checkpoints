import { bindSceneGestures,clampSceneZoom,panLimits } from './scene-gestures.mjs';

export function investigationView(sheet,onChange) {
  let viewport,art,source,unbind,zoom=1,x=0,y=0;
  const resize=new ResizeObserver(paint);

  function paint() {
    if(!viewport||!art)return;
    [x,y]=panLimits(art.offsetWidth,art.offsetHeight,viewport.clientWidth,viewport.clientHeight,zoom,x,y);
    art.style.setProperty('--scene-zoom',zoom);
    art.style.setProperty('--scene-pan-x',x+'px');
    art.style.setProperty('--scene-pan-y',y+'px');
    viewport.dataset.zoom=String(Math.round(zoom*100));
    onChange();
  }

  return function sync() {
    const next=sheet.querySelector('[data-investigation-view]');
    if(next===viewport)return;
    unbind?.();
    resize.disconnect();
    viewport=next;
    art=viewport?.querySelector('[data-investigation-art]');
    if(!art)return;
    const image=art.querySelector('img').getAttribute('src');
    if(image!==source){source=image;zoom=1;x=y=0;}
    unbind=bindSceneGestures(viewport,{
      pinch(factor,before,after){
        const bounds=viewport.getBoundingClientRect();
        const cx=bounds.x+bounds.width/2,cy=bounds.y+bounds.height/2;
        const nextZoom=clampSceneZoom(zoom*factor),ratio=nextZoom/zoom;
        x=after.x-cx-(before.x-cx-x)*ratio;
        y=after.y-cy-(before.y-cy-y)*ratio;
        zoom=nextZoom;
        paint();
      },
      pan(dx,dy){x+=dx;y+=dy;paint();},
      doubleTap(){zoom=1;x=y=0;paint();},
    });
    resize.observe(viewport);
    resize.observe(art);
    paint();
  };
}
