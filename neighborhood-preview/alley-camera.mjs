// Crop inside the base shot, following the player without revealing new edges.
export function followAlleyZoom(camera,zoom,width,height,player) {
  if(camera.view?.enabled)camera.clearViewOffset();
  if(zoom===1)return;
  const focus=player.project(camera);
  const cropWidth=width/zoom,cropHeight=height/zoom;
  const left=Math.min(width-cropWidth,Math.max(0,(focus.x+1)*width/2-cropWidth/2));
  const top=Math.min(height-cropHeight,Math.max(0,(1-focus.y)*height/2-cropHeight/2));
  camera.setViewOffset(width,height,left,top,cropWidth,cropHeight);
}
