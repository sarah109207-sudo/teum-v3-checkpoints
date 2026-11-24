import * as T from 'three';
import { createAvatar } from './avatar.mjs';
import { contact, insideScene, parcels, roomEntry, streetScene } from './scenes.mjs';

const preview = document.querySelector('#preview');
const world = document.querySelector('#world');
const map = document.querySelector('#minimap');
const mapContext = map.getContext('2d');
const quest = document.querySelector('#quest');
const look = document.querySelector('#look');
const exit = document.querySelector('#exit');
const interact = document.querySelector('#interact');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

const keys = new Set();
const camera = new T.PerspectiveCamera(32, 1, .063, 55);
const street = streetScene();
const hall = insideScene();
const avatar = createAvatar(street);
const footShadow = contact(street, 1.30, .95, 0, 0, .82);
const location = avatar.root.position.set(-.53, .004, 1.06);
avatar.root.rotation.y = .45;

const pointer = new T.Vector2();
const ray = new T.Raycaster();
const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
const destination = new T.Vector3();
const deltaMove = new T.Vector3();
const newEye = new T.Vector3();
const newFocus = new T.Vector3();
const focus = new T.Vector3();
const facing = new T.Vector3();
const indicator = new T.Vector3();
const crop = new T.Vector3();
const centerOfDoor = new T.Vector3(roomEntry.x, 2.68, -1.09);

let renderer, width = 1, height = 1;
let view = 'overhead', returnView = 'overhead', board = false, walkTo = false, nearEntry = false;
let orbit = .33, shoulder = 0, snapCamera = true, gesture, walkDistance = 0, lastTime = 0, nextMapAt = 0;

try {
  renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = .97;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  world.append(renderer.domElement);
  preview.dataset.renderer = 'three-webgl';
} catch (error) {
  document.querySelector('#unavailable').hidden = false;
  console.error(error);
}

function resize() {
  const rect = world.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer?.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65));
  renderer?.setSize(width, height, false);
  snapCamera = true;
}

function paintMap() {
  const ctx = mapContext, w = map.width, h = map.height;
  const horizontal = x => (x + 8) * (w / 16);
  const vertical = z => (z + 7) * (h / 11);
  const box = (x, y, width, height, color, radius = 6) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  };
  ctx.clearRect(0, 0, w, h);
  box(0, 0, w, h, '#ddd2c8', 0);
  box(0, vertical(.18), w, 67, '#b0a4ad', 0);
  box(0, vertical(-1.12), w, 19, '#cbbab3', 0);
  for (const lot of parcels) {
    box(horizontal(lot.x - lot.w / 2), vertical(lot.z - lot.d / 2), lot.w * w / 16, lot.d * h / 11, lot.color);
  }
  if (walkTo) {
    ctx.beginPath();
    ctx.strokeStyle = '#f2e9dc';
    ctx.lineWidth = 4;
    ctx.setLineDash([5, 5]);
    ctx.moveTo(horizontal(location.x), vertical(location.z));
    ctx.lineTo(horizontal(destination.x), vertical(destination.z));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const pinX = horizontal(roomEntry.x), pinY = vertical(roomEntry.z) - 6;
  box(pinX - 10, pinY - 10, 20, 20, '#805141', 7);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 16px sans-serif';
  ctx.fillStyle = '#fff4d9';
  ctx.fillText('!', pinX, pinY + 1);
  ctx.beginPath();
  ctx.arc(horizontal(location.x), vertical(location.z), 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#4d746b';
  ctx.strokeStyle = '#f9fbef';
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();
}

function announce(message) { document.querySelector('#status').textContent = message; }

function interfaceState() {
  const inside = view === 'inside';
  const overShoulder = view === 'shoulder';
  preview.dataset.view = view;
  look.hidden = inside;
  look.setAttribute('aria-pressed', String(overShoulder));
  exit.hidden = !inside;
  document.querySelector('#place').textContent = inside ? '원룸 안' : '원룸 골목';
  document.querySelector('#mode').textContent = inside ? '1인칭' : overShoulder ? '어깨 너머' : '내려다보기';
  document.querySelector('#hint').hidden = inside || nearEntry;
  document.querySelector('#hint').textContent = overShoulder ? '끌어서 둘러보기' : '길을 눌러 이동';
  interact.hidden = !inside && !nearEntry;
  interact.textContent = inside ? board ? '게시판 닫기' : '게시판 보기' : '들어가기';
  quest.hidden = inside;
}

function changeView(next) {
  walkTo = false;
  keys.clear();
  if (next === 'shoulder') {
    shoulder = Math.atan2(roomEntry.x - location.x, roomEntry.z - location.z);
    avatar.root.rotation.y = shoulder;
  }
  if (next === 'inside') returnView = view;
  view = next;
  board = false;
  snapCamera = true;
  interfaceState();
  announce(cameraLabel());
}

function cameraLabel() {
  if (view === 'inside') return '원룸 안, 1인칭';
  return view === 'shoulder' ? '어깨 너머 시점' : '위에서 내려다보는 시점';
}

function act() {
  if (view === 'inside') {
    board = !board;
    interfaceState();
    announce(board ? '공용 게시판을 보고 있어요.' : '원룸 안을 보고 있어요.');
  } else if (nearEntry) {
    changeView('inside');
    interact.focus({ preventScroll: true });
  }
}

function goOutside() {
  changeView(returnView);
  world.focus({ preventScroll: true });
}

function walk(delta) {
  deltaMove.set(Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')), 0,
    Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup')));
  if (deltaMove.lengthSq()) {
    deltaMove.normalize().multiplyScalar(2.26 * delta);
    walkTo = false;
  } else if (walkTo) {
    deltaMove.copy(destination).sub(location).setY(0);
    const remaining = deltaMove.length();
    if (remaining < .035) walkTo = false;
    deltaMove.setLength(Math.min(remaining, 2.26 * delta));
  }
  const x = T.MathUtils.clamp(location.x + deltaMove.x, -3.45, 3.45);
  const z = T.MathUtils.clamp(location.z + deltaMove.z, -.505, 3.36);
  const travel = Math.hypot(x - location.x, z - location.z);
  if (travel > .0001) {
    const heading = Math.atan2(x - location.x, z - location.z);
    const prior = avatar.root.rotation.y;
    avatar.root.rotation.y = prior + Math.atan2(Math.sin(heading - prior), Math.cos(heading - prior)) * Math.min(delta * 13, 1);
    walkDistance += travel;
    location.set(x, .004, z);
  }
  const atEntry = Math.hypot(location.x - roomEntry.x, location.z - roomEntry.z) < .66;
  if (atEntry !== nearEntry) {
    nearEntry = atEntry;
    interfaceState();
    if (nearEntry) announce('원룸 입구. 들어가기를 선택할 수 있어요.');
  }
  footShadow.position.set(location.x, .026, location.z);
  preview.dataset.distance = walkDistance.toFixed(3);
  preview.dataset.walking = String(travel > .0001);
  preview.dataset.position = `${location.x.toFixed(3)},${location.z.toFixed(3)}`;
  return travel > .0001;
}

function setCamera(delta) {
  if (view === 'inside') {
    newEye.set(board ? -.52 : .01, board ? 1.54 : 1.61, board ? .98 : 2.73);
    newFocus.set(board ? -.72 : -.23, board ? 1.60 : 1.36, -1.96);
    camera.fov = board ? 60 : 67;
  } else if (view === 'shoulder') {
    facing.set(Math.sin(shoulder), 0, Math.cos(shoulder));
    newEye.copy(location).addScaledVector(facing, -2.46);
    newEye.x += -facing.z * .53;
    newEye.z += facing.x * .53;
    newEye.y = 1.73;
    newFocus.copy(location).addScaledVector(facing, 3.35);
    newFocus.y = 1.55;
    camera.fov = 54;
  } else {
    newFocus.set(-.70 + (location.x + .53) * .22 - (location.z - 1.42) * .17, 1.53, -1.26 + (location.z - 1.42) * .29);
    newEye.copy(newFocus).add(new T.Vector3(Math.sin(orbit) * 9.71, 7.41, Math.cos(orbit) * 9.71));
    camera.fov = 34.5;
  }
  const ease = snapCamera || reduce.matches ? 1 : 1 - Math.exp(-delta * 9);
  camera.position.lerp(newEye, ease);
  focus.lerp(newFocus, ease);
  camera.lookAt(focus);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  snapCamera = false;
}

function placeIndicator() {
  if (view === 'inside') return;
  indicator.copy(centerOfDoor).project(camera);
  const visible = indicator.z < 1 && indicator.z > -1 && Math.abs(indicator.x) < .97 && Math.abs(indicator.y) < .98;
  quest.hidden = !visible;
  if (visible) {
    quest.style.left = `${(indicator.x + 1) * width / 2}px`;
    quest.style.top = `${(1 - indicator.y) * height / 2}px`;
  }
  if (view === 'overhead') {
    const foot = crop.copy(location).project(camera).y;
    const head = crop.copy(location).add(new T.Vector3(0, 1.98, 0)).project(camera).y;
    preview.dataset.avatarHeight = (Math.abs(head - foot) / 2).toFixed(3);
  }
}

function tick(now) {
  const delta = Math.min(.038, lastTime ? (now - lastTime) / 1000 : .016);
  lastTime = now;
  if (view !== 'inside') avatar.animate(delta, now / 1000, walk(delta));
  setCamera(delta);
  renderer.render(view === 'inside' ? hall : street, camera);
  placeIndicator();
  if (view !== 'inside' && now > nextMapAt) { paintMap(); nextMapAt = now + 100; }
  requestAnimationFrame(tick);
}

look.addEventListener('click', () => changeView(view === 'shoulder' ? 'overhead' : 'shoulder'));
exit.addEventListener('click', goOutside);
interact.addEventListener('click', act);
world.addEventListener('pointerdown', event => {
  if (view === 'inside' || !event.isPrimary) return;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, prevX: event.clientX, dragged: false };
  world.setPointerCapture(event.pointerId);
});
world.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  gesture.dragged ||= Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 9;
  if (!gesture.dragged) return;
  const movement = (event.clientX - gesture.prevX) * .007;
  if (view === 'overhead') orbit = T.MathUtils.clamp(orbit - movement, -.64, .91);
  else shoulder -= movement;
  gesture.prevX = event.clientX;
});
world.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const dragged = gesture.dragged;
  gesture = undefined;
  if (dragged || view === 'inside') return;
  const rect = world.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / width * 2 - 1, 1 - (event.clientY - rect.top) / height * 2);
  ray.setFromCamera(pointer, camera);
  if (ray.ray.intersectPlane(ground, destination)) {
    destination.x = T.MathUtils.clamp(destination.x, -3.45, 3.45);
    destination.z = T.MathUtils.clamp(destination.z, -.505, 3.36);
    walkTo = true;
  }
});
world.addEventListener('pointercancel', () => { gesture = undefined; });
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target instanceof HTMLButtonElement && [' ', 'Enter', 'Tab'].includes(event.key)) return;
  const key = event.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
    if (view !== 'inside') keys.add(key);
  } else if (key === ' ' || key === 'enter') {
    if (!event.repeat) act();
  } else if (key === 'escape' && view === 'inside') goOutside();
  else return;
  event.preventDefault();
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());
new ResizeObserver(resize).observe(world);
interfaceState();
if (renderer) { resize(); requestAnimationFrame(tick); }
