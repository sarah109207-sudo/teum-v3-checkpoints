import assert from 'node:assert/strict';
import test from 'node:test';
import { OrthographicCamera,PerspectiveCamera,Vector3 } from 'three';
import { followAlleyZoom } from './alley-camera.mjs';
import { clampSceneZoom,panLimits } from './scene-gestures.mjs';

test('close alley zoom follows the player inside the original camera frame',()=>{
  const width=390,height=844;
  for(const camera of [new PerspectiveCamera(57,width/height,.08,84),new OrthographicCamera(-4,4,8,-8,.08,84)]) {
    camera.position.set(0,5,9);
    camera.lookAt(0,1,0);
    camera.updateMatrixWorld();
    const actor=new Vector3(0,1,0);
    followAlleyZoom(camera,2,width,height,actor.clone());
    assert.equal(camera.view.width,width/2);
    assert.equal(camera.view.height,height/2);
    assert(Math.abs(actor.clone().project(camera).x)<.001);
    for(const x of [-20,20]){
      followAlleyZoom(camera,2,width,height,new Vector3(x,1,0));
      assert(camera.view.offsetX>=0&&camera.view.offsetX+camera.view.width<=width);
      assert(camera.view.offsetY>=0&&camera.view.offsetY+camera.view.height<=height);
    }
    followAlleyZoom(camera,1,width,height,actor.clone());
    assert.equal(camera.view.enabled,false);
  }
});

test('investigation pan is restricted to the visible artwork at every zoom',()=>{
  assert.deepEqual([clampSceneZoom(.4),clampSceneZoom(3)],[1,2]);
  assert.deepEqual(panLimits(390,680,390,610,1,50,150),[0,35]);
  assert.deepEqual(panLimits(390,680,390,610,2,-500,900),[-195,375]);
});
