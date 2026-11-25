import { MathUtils } from 'three';

export function playerGait() {
  let phase=0;
  return {
    motion:0,stride:0,bob:0,
    update(delta,elapsed,walking) {
      this.motion=MathUtils.damp(this.motion,walking?1:0,12,delta);
      phase+=delta*9.6*this.motion;
      this.stride=Math.sin(phase);
      this.bob=Math.abs(this.stride)*.019*this.motion+Math.sin(elapsed*2.3)*.004;
    },
    shoulder(side) {return side*this.stride*.45*this.motion-.034;},
    elbow(side) {return -.105-Math.max(0,-side*this.stride)*.32*this.motion;},
    hip(side) {return -side*this.stride*.44*this.motion;},
    knee(side) {return Math.max(0,-side*Math.cos(phase))*.55*this.motion;},
  };
}
