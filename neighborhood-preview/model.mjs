import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const boxCache = new Map();
const ball = new T.SphereGeometry(1, 24, 16);
const sharedGeometry = new WeakSet([ball]);
export const isSharedGeometry = geometry => sharedGeometry.has(geometry);

export const clay = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .88, ...options });

export function rounded(w, h, d, radius = .04) {
  const key = [w, h, d, radius].join('/');
  if (!boxCache.has(key)) {
    const geometry=new RoundedBoxGeometry(w, h, d, 2, radius);
    sharedGeometry.add(geometry);
    boxCache.set(key,geometry);
  }
  return boxCache.get(key);
}

export function object(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export const block = (parent, material, size, at, bevel) => object(parent, rounded(...size, bevel), material, ...at);

export function oval(parent, material, scale, at) {
  const mesh = object(parent, ball, material, ...at);
  mesh.scale.set(...scale);
  return mesh;
}

export function group(parent, x = 0, y = 0, z = 0) {
  const result = new T.Group();
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

export function tube(parent, material, points, radius, sides = 8) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  return object(parent, new T.TubeGeometry(curve, Math.max(8, points.length * 4), radius, sides, false), material);
}

export function surface(positions, indices) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Each level describes the cross-section of a sculpted piece, from hem to top.
export function loft(parent, material, levels) {
  const positions = [], indices = [], sides = 32;
  for (const [y, width, depth, shift = 0] of levels) {
    for (let i = 0; i < sides; i++) {
      const angle = i / sides * Math.PI * 2;
      positions.push(Math.sin(angle) * width, y, Math.cos(angle) * depth + shift);
    }
  }
  for (let row = 0; row < levels.length - 1; row++) {
    for (let i = 0; i < sides; i++) {
      const a = row * sides + i, b = row * sides + (i + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  return object(parent, surface(positions, indices), material);
}
