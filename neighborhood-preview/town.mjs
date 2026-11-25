const building = (id, title, x, z, w, d, h, color, details = {}) => ({
  id, title, x, z, w, d, h, color, doorX: x + w * .20, doorZ: z + d / 2 + .60, ...details,
});

export const places = [
  building('home', '내 원룸', -3.30, -2.54, 3.10, 2.82, 3.63, '#c1949c', { primary: true, doorX: -2.75, short: '원룸' }),
  building('office', '행정복지센터', .63, -2.78, 3.35, 2.94, 3.33, '#dfccb0', { short: '센터' }),
  building('faculty', '교수 연구동', 2.62, -6.86, 3.04, 2.74, 3.64, '#c7c0c0', { short: '연구동' }),
  building('hall', '학생회관', -1.45, -7.45, 3.14, 2.84, 3.32, '#c8d0b7', { short: '학생회관' }),
  building('cafe', '카페', 4.54, -2.18, 2.72, 2.28, 2.66, '#e2c9b9', { short: '카페' }),
  building('mart', '알바 마트', -7.02, -3.09, 2.90, 2.62, 2.83, '#c8d2ce', { short: '마트', closed: true }),
  { id: 'stop', title: '버스 정류장', short: '정류장', x: -.15, z: 3.22, doorX: -.37, doorZ: 2.36, w: 0, d: 0 },
];
export const byPlace = Object.fromEntries(places.map(place => [place.id, place]));
export const insidePlaces = places.filter(place => place.w && !place.closed);
export const worldBounds = { left: -9.3, right: 7.3, front: 4.08, back: -9.15 };
export const points = {
  landlord: { place: 'home', type: 'npc', name: '집주인 아주머니', at: [.37, .078, -.39], coat: '#a87581', hair: 'perm', shape: 'round', mature: true, garment: 'apron', apron: '#c9ac83', trousers: '#66564d' },
  clerk: { place: 'office', type: 'npc', name: '민원 주무관', at: [.01, 0, -1.83], coat: '#bfd3dc', hair: 'parted', shape: 'slim', garment: 'shirt', gear: 'badge', trousers: '#586574' },
  prof: { place: 'faculty', type: 'npc', name: '정 교수님', at: [.48, 0, -1.77], coat: '#9e806e', face: 'glasses', hair: 'silver', shape: 'long', mature: true, garment: 'cardigan', trousers: '#6d6a63' },
  yuri: { place: 'street', type: 'npc', name: '유리', at: [-.80, 0, .78], coat: '#e2cfab', face: 'freckles', hair: 'long', shape: 'slim', garment: 'apron', apron: '#56796c', trousers: '#71635b' },
  board: { place: 'hall', type: 'object', name: '학생회관 게시판', at: [-.86, 1.99, -1.80] },
  cboard: { place: 'hall', type: 'object', name: '동네 문화 게시판', at: [.86, 1.99, -1.80] },
  bus: { place: 'stop', type: 'object', name: '정류장 안내판', at: [-.60, 1.74, 3.07] },
  minji: { place: 'cafe', type: 'npc', name: '민지', at: [-.61, 0, -1.16], coat: '#a99abd', face: 'freckles', hair: 'bob', shape: 'round', garment: 'sweatshirt', gear: 'headphones', trousers: '#846e70' },
  taeo: { place: 'cafe', type: 'npc', name: '태오', at: [.68, 0, -1.33], coat: '#aeb899', hair: 'parted', shape: 'long', garment: 'shirt', gear: 'camera', trousers: '#656270' },
};

const margin = .30;
const solid = places.filter(place => place.w).map(({x, z, w, d}) => ({ x, z, w:w/2+margin, d:d/2+margin }));
export const isWalkable = (x, z) => x >= worldBounds.left && x <= worldBounds.right && z >= worldBounds.back && z <= worldBounds.front &&
  !solid.some(box => Math.abs(x - box.x) < box.w && Math.abs(z - box.z) < box.d);

function clearLine(a, b) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .13));
  return Array.from({length: steps}, (_, i) => i / steps).every(t => isWalkable(a.x + (b.x-a.x)*t, a.z + (b.z-a.z)*t)) && isWalkable(b.x, b.z);
}

// A small grid routes around building footprints, then collapses a clear straight section to one segment.
export function pathBetween(start, end) {
  if (!isWalkable(end.x, end.z)) return [];
  if (clearLine(start, end)) return [{x: end.x, z: end.z}];
  const cell = .42;
  const key = ({x,z}) => `${x}/${z}`;
  const grid = p => ({ x: Math.round(p.x / cell), z: Math.round(p.z / cell) });
  const space = p => ({ x: p.x * cell, z: p.z * cell });
  const goal = grid(end);
  const first = { ...grid(start), previous: null };
  const frontier = [first], visited = new Set([key(first)]);
  let current;
  for (let cursor = 0; cursor < frontier.length; cursor++) {
    current = frontier[cursor];
    if (Math.abs(current.x - goal.x) + Math.abs(current.z - goal.z) <= 2 && clearLine(space(current), end)) {
      const points = [{x: end.x, z: end.z}];
      for (let node = current; node?.previous; node = node.previous) points.unshift(space(node));
      const path = [];
      for (let origin = start; points.length; origin = path.at(-1)) {
        let i = 0;
        while (i + 1 < points.length && clearLine(origin, points[i + 1])) i++;
        path.push(points[i]);
        points.splice(0, i + 1);
      }
      return path;
    }
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next = { x: current.x + dx, z: current.z + dz, previous: current };
      if (!visited.has(key(next)) && isWalkable(next.x * cell, next.z * cell)) {
        visited.add(key(next));
        frontier.push(next);
      }
    }
  }
  return [];
}
