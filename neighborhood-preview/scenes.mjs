import * as T from 'three';
import { block, clay, group, object, oval, rounded, tube } from './model.mjs';
import { byPlace, places } from './town.mjs';

const churchWhite = clay('#e0cbb8');
const grayStone = clay('#b8a9a8');
const ledge = clay('#c7b8b4');
const roofColors = { home:'#caaa9f', office:'#cbc8ae', faculty:'#b5c7c1', hall:'#aebca2', cafe:'#d4b59c', mart:'#b6c8c3' };
const roofVent = clay('#7b8b86');
const mortar = clay('#b0878e');
const jade = clay('#727f69');
const doorInset = clay('#607163');
const glass = clay('#879b9d', { roughness: .34, metalness: .06 });
const darkGlass = clay('#637577', { roughness: .40 });
const rubber = clay('#5c5258');
const hardware = clay('#dec5b7', { roughness: .50, metalness: .08 });
const soil = clay('#aa8d79');
const greens = ['#96a880', '#a9ab82', '#8e9c78', '#b1b592'].map(color => clay(color));
const transform = new T.Object3D();

function texture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  return new T.CanvasTexture(canvas);
}

const grain = texture(128, (ctx, size) => {
  const data = ctx.createImageData(size, size);
  let state = 77;
  for (let i = 0; i < data.data.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const value = 122 + (state >>> 28) * 2;
    data.data.set([value, value, value, 255], i);
  }
  ctx.putImageData(data, 0, 0);
});
grain.wrapS = grain.wrapT = T.RepeatWrapping;
grain.repeat.set(2, 2);

const shadowTexture = texture(96, (ctx, size) => {
  const center = size / 2;
  const tint = ctx.createRadialGradient(center, center, 0, center, center, center);
  tint.addColorStop(0, 'rgba(60,43,48,0.68)');
  tint.addColorStop(.42, 'rgba(65,49,55,0.40)');
  tint.addColorStop(1, 'rgba(65,49,55,0)');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, size, size);
});
shadowTexture.colorSpace = T.SRGBColorSpace;

export function contact(parent, width, depth, x, z, opacity = .8) {
  const material = new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const footprint = new T.Mesh(new T.PlaneGeometry(width, depth), material);
  footprint.rotation.x = -Math.PI / 2;
  footprint.position.set(x, .014, z);
  footprint.renderOrder = 2;
  parent.add(footprint);
  return footprint;
}

function lights(scene, indoors) {
  scene.add(new T.HemisphereLight(indoors ? '#f6edf2' : '#fffbec', indoors ? '#b8a194' : '#bdac91', indoors ? 2.06 : 1.72));
  const sun = new T.DirectionalLight(indoors ? '#fff3dd' : '#fff1d7', indoors ? 1.35 : 2.68);
  sun.position.set(indoors ? -5 : -7, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, bottom: -12, top: 12, near: .5, far: 34 });
  sun.shadow.normalBias = .027;
  sun.shadow.bias = -.00012;
  sun.shadow.radius = indoors ? 3.6 : 1.35;
  scene.add(sun);
  const bounce = new T.DirectionalLight(indoors ? '#c6d4ec' : '#e5f3ed', indoors ? .31 : .28);
  bounce.position.set(3, 4, -7);
  scene.add(bounce);
}

function windowFrame(parent, x, y, z, width, height, rotation = 0) {
  const frame = group(parent, x, y, z);
  frame.rotation.y = rotation;
  block(frame, churchWhite, [width + .14, height + .14, .133], [0, 0, 0], .067);
  block(frame, darkGlass, [width - .014, height, .035], [0, 0, .072], .032);
  block(frame, glass, [width - .08, height - .10, .025], [0, .005, .094], .020);
  block(frame, churchWhite, [.046, height + .01, .06], [0, 0, .111], .012);
  block(frame, ledge, [width + .22, .080, .200], [0, -height / 2 - .058, .043], .035);
  const glimmer = clay('#aec2bd');
  block(frame, glimmer, [width * .31, .022, .014], [-width * .23, height * .30, .114], .007).rotation.z = -.1;
  return frame;
}

function brickwork(parent, width, depth, h) {
  const base = clay('#ffffff', { bumpMap: grain, bumpScale: .021 });
  const tints = ['#bc8d96', '#c1949c', '#bd8c94', '#c49ba0', '#bf9096', '#c2969d', '#bc929b'].map(value => new T.Color(value));
  const surfaces = [[width, 0, depth / 2], [depth, Math.PI / 2, width / 2], [depth, -Math.PI / 2, width / 2]];
  for (const [span, rotation, front] of surfaces) {
    const wall = group(parent);
    wall.rotation.y = rotation;
    const perRow = Math.ceil(span / .55) + 1, rows = Math.floor((h-.06)/.267), cells = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < perRow; col++) {
        const x = -span / 2 + col * .55 - (row % 2 ? .275 : 0);
        const left = Math.max(-span / 2 + .017, x + .007);
        const right = Math.min(span / 2 - .017, x + .544);
        if (right - left > .052) cells.push({ i: row, col, mid: (left + right) / 2, width: right - left });
      }
    }
    const bricks = new T.InstancedMesh(rounded(.55, .256, .077, .019), base, cells.length);
    bricks.castShadow = bricks.receiveShadow = true;
    cells.forEach(({i, col, mid, width}, index) => {
      transform.position.set(mid, .28 + i * .267, front);
      transform.scale.set(width / .55, 1, 1);
      transform.updateMatrix();
      bricks.setMatrixAt(index, transform.matrix);
      bricks.setColorAt(index, tints[(i * 53 + col * 17 + i * col) % tints.length]);
    });
    wall.add(bricks);
  }
}

function rooftop(parent, { id,w,d,primary }, top) {
  const trim=primary ? ledge : churchWhite;
  block(parent, trim, [w + .16, .18, d + .16], [0, top - .08, 0], .07);
  block(parent, clay(roofColors[id]), [w - .12, .061, d - .12], [0, top + .003, 0], .023);
  for (const side of [-1, 1]) {
    block(parent, trim, [w + .23, .21, .15], [0, top + .080, side * (d / 2 + .028)], .06);
    block(parent, trim, [.15, .21, d - .050], [side * (w / 2 + .031), top + .080, 0], .06);
  }
  if (id !== 'hall') {
    const x=primary ? -w*.28 : w*.28;
    const ac=group(parent,x,top+.031,-d*.25);
    block(ac,churchWhite,[.57,.254,.365],[0,.176,0],.039);
    for (const side of [-1,1]) block(ac,grayStone,[.105,.059,.365],[side*.164,.048,0],.015);
    block(ac,roofVent,[.245,.143,.024],[-.111,.177,.184],.022);
    for (let i=0;i<4;i++) block(ac,churchWhite,[.192,.009,.013],[-.112,.131+i*.028,.198],.003);
  }
  if (primary || id==='hall' || id==='cafe') {
    const garden=group(parent,0,top+.03,0);
    planter(garden,w*.25,d*.24,.43);
    oval(garden,soil,[.105,.102,.105],[w*.21,.120,-d*.21]);
    oval(garden,greens[1],[.095,.142,.080],[w*.21,.236,-d*.21]);
  }
}

function frontDoor(parent, x, z) {
  const front = group(parent, x, 0, z);
  block(front, grayStone, [1.46,.13,.70], [0,.083,.33], .044);
  block(front, churchWhite, [1.36,.125,.48], [0,.183,.229], .039);
  block(front, churchWhite, [1.31,1.92,.147], [0,1.15,.026], .055);
  block(front, jade, [.986,1.72,.122], [0,1.13,.110], .045);
  block(front, doorInset, [.832,1.52,.051], [0,1.13,.183], .035);
  block(front, glass, [.730,1.04,.052], [0,1.28,.201], .029);
  block(front, jade, [.757,.400,.070], [0,.531,.203], .032);
  block(front, jade, [.759,.048,.072], [0,1.722,.197], .016);
  tube(front, hardware, [[.31,.918,.215],[.31,.955,.265],[.31,1.113,.265],[.31,1.151,.215]], .019);
  block(front, ledge, [1.53,.19,.43], [0,2.16,.152], .073);
  block(front, rubber, [.137,.230,.084], [.631,1.10,.130], .026);
  block(front, glass, [.088,.048,.012], [.631,1.158,.175], .011);
  for (let row = 0; row < 3; row++) for (let column = 0; column < 3; column++) {
    block(front, hardware, [.014,.014,.008], [.604 + column * .025,1.112 - row * .026,.178], .003);
  }
}

function building(parent, info) {
  const { x, z, w, d, h, color, primary = false } = info;
  const house = group(parent, x, 0, z);
  block(house, primary ? mortar : clay(color, { bumpMap: grain, bumpScale: .013 }), [w, h, d], [0, h / 2 + .05, 0], .081);
  if (primary) brickwork(house, w, d, h);
  block(house, grayStone, [w + .11,.18,d + .11], [0,.10,0], .040);
  rooftop(house, info, h + .10);
  const front = d / 2 + .073;
  const top = primary ? h * .77 : h * .74;
  windowFrame(house, -w * .26, top, front, 1.06,.82);
  windowFrame(house, w * .23, top, front, 1.02,.82);
  windowFrame(house, -w * .26, 1.38, front, 1.06,.82);
  windowFrame(house, w / 2 + .075, top,-d * .03, .89,.80, Math.PI / 2);
  windowFrame(house, w / 2 + .075, 1.36,-d * .03, .89,.80, Math.PI / 2);
  frontDoor(house, info.doorX - x, front);
  if (primary) {
    const corner = w / 2 - .165;
    tube(house, churchWhite, [[corner,h+.065,front],[corner,h-.13,front+.067],[corner,2.88,front+.073],[corner,1.15,front+.074],[corner,.39,front+.073],[corner-.12,.25,front+.085],[corner-.135,.06,front+.09]], .052, 12);
    for (const level of [.50,1.49,2.52,3.48]) oval(house, ledge, [.073,.038,.061], [corner,level,front+.071]);
    block(house, grayStone, [.235,.307,.14], [corner-.176,.91,front+.059], .034);
    block(house, ledge, [.177,.158,.022], [corner-.176,.93,front+.14], .028);
  }
}

function planter(parent, x, z, size = 1) {
  const plant = group(parent, x, 0, z);
  plant.scale.setScalar(size);
  block(plant, ledge, [1.19,.14,.61], [0,.062,0], .065);
  block(plant, soil, [1.07,.035,.49], [0,.143,0], .05);
  for (const [cx, cz, height, width] of [[-.24, .02, .44, .17],[.22, .04, .27, .11]]) {
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.399, distance = .11 + .035 * (i % 3);
      const leaf = oval(plant, greens[i % greens.length], [width * (.75 + .10 * (i % 4)), height * .54, width * .80],
        [cx + Math.cos(angle) * distance, .26 + height * (.13 + (i % 3) * .12), cz + Math.sin(angle) * distance]);
      leaf.rotation.set(Math.sin(angle) * .62, angle, -Math.cos(angle) * .41);
    }
  }
}

export function streetScene() {
  const scene = new T.Scene();
  scene.background = new T.Color('#dbe9e8');
  scene.fog = new T.Fog('#e1ede8', 32, 59);
  lights(scene, false);
  block(scene, clay('#ada5a0', { bumpMap: grain, bumpScale: .023 }), [65,.25,44], [0,-.126,3], .035);
  block(scene, grayStone, [35,.16,2.12], [1,.033,-.86], .04);
  const tiles = new T.InstancedMesh(rounded(.56,.045,.44,.018), clay('#ffffff', { bumpMap: grain, bumpScale: .013 }), 224);
  tiles.receiveShadow = true;
  const tileColors = ['#c5b4a3','#cbbab0','#cbb5a7','#beafa4','#cebfaf'].map(value => new T.Color(value));
  for (let i = 0; i < tiles.count; i++) {
    const row = Math.floor(i / 56), col = i % 56;
    transform.position.set(-14.9 + col * .565 + (row % 2) * .287, .127, -1.56 + row * .447);
    transform.scale.setScalar(1);
    transform.updateMatrix();
    tiles.setMatrixAt(i, transform.matrix);
    tiles.setColorAt(i, tileColors[(row * 53 + col * 7 + col * row) % tileColors.length]);
  }
  scene.add(tiles);
  for (let i = -16; i < 18; i++) block(scene, ledge, [.87,.164,.16], [i * .882,.079,.194], .042);
  const paint = clay('#bcaaa9');
  block(scene, paint, [33,.008,.054], [0,.001,.42], .003).castShadow = false;
  const hatch = object(scene, new T.CylinderGeometry(.22,.22,.015,32), clay('#857882'), 1.51,.009,.89);
  hatch.castShadow = false;
  const rim = object(scene, new T.TorusGeometry(.184,.011,7,28), grayStone, 1.51,.018,.89);
  rim.rotation.x = -Math.PI / 2;
  for (let i = -3; i <= 3; i++) block(scene, rubber, [.23,.008,.014], [1.51,.022,.89 + i * .037], .004).rotation.y = .16;
  block(scene, grayStone, [13.8,.115,1.54], [-.88,.04,-4.95], .048);
  block(scene, grayStone, [1.56,.117,5.12], [-1.37,.041,-2.82], .045);
  block(scene, grayStone, [1.64,.124,1.09], [.08,.042,3.36], .047);
  for (const info of places.filter(place => place.w)) {
    building(scene, info);
    planter(scene, info.x - info.w * .33, info.doorZ -.06, .71);
  }
  const stop = group(scene,-.58,0,3.10);
  block(stop, doorInset, [.12,1.77,.12],[0,.92,0],.046);
  block(stop, churchWhite, [.94,.73,.105],[0,1.30,0],.064);
  const sign = object(stop, new T.PlaneGeometry(.78,.58), paperLabel('버스 정류장',['노선 안내']),0,1.30,-.058);
  sign.rotation.y = Math.PI;
  oval(stop,doorInset,[.16,.156,.096],[0,1.83,0]);
  const bus = group(scene, 0, .03, 2.28);
  block(bus, clay('#9fae90'), [2.65,.88,1.01],[0,.61,0],.11);
  block(bus, churchWhite, [2.63,.28,1.015],[0,.91,0],.085);
  for (const side of [-1,1]) {
    for (const x of [-.83,-.27,.28,.84]) block(bus,glass,[.45,.33,.044],[x,.76,side*.519],.043);
    for (const x of [-.81,.81]) oval(bus,rubber,[.196,.196,.074],[x,.225,side*.460]);
  }
  block(bus,darkGlass,[.054,.29,.75],[1.319,.80,0],.045);
  scene.userData.bus = bus;
  return scene;
}

function paperLabel(title, lines, paperColor = '#efe3cd') {
  const painted = texture(384, (ctx, size) => {
    ctx.fillStyle = paperColor;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#48645b';
    ctx.fillRect(36, 48, 312, 7);
    ctx.font = 'bold 37px Malgun Gothic, sans-serif';
    ctx.fillText(title, 37, 112);
    ctx.fillStyle = '#5a5551';
    ctx.font = '24px Malgun Gothic, sans-serif';
    lines.forEach((line, index) => ctx.fillText(line, 37, 178 + index * 49));
  });
  painted.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map: painted });
}

export function insideScene() {
  const scene = new T.Scene();
  scene.background = new T.Color('#c7b9b2');
  lights(scene, true);
  const walls = clay('#d4c3b2', { bumpMap: grain, bumpScale: .013 });
  const trim = clay('#b28e7d');
  const cream = clay('#e6d6c2');
  const green = clay('#81948a');
  const greenDark = clay('#5c7470');
  block(scene, walls, [4.54,2.95,.21], [0,1.48,-2.12], .046);
  block(scene, walls, [.20,2.95,5.3], [-2.20,1.48,.34], .044);
  block(scene, walls, [.20,2.95,5.3], [2.20,1.48,.34], .044);
  block(scene, cream, [4.39,.17,5.34], [0,2.98,.34], .031).castShadow = false;
  block(scene, trim, [4.39,.15,.15], [0,.12,-1.99], .025);
  block(scene, trim, [.13,.15,5.10], [-2.09,.12,.36], .025);
  block(scene, clay('#b49888'), [4.28,.160,5.0], [0,-.047,.32], .030);
  const tileMats = ['#c5ab9b','#cbb1a0','#c7ad9e','#c6aea0'].map(value => clay(value));
  for (let row = 0; row < 10; row++) for (let i = 0; i < 9; i++) {
    block(scene, tileMats[(i * 7 + row * 11) % tileMats.length], [.461,.047,.477], [-1.901 + i * .475,.052,-1.82 + row * .486], .014);
  }
  const board = group(scene, -.72, 1.62, -1.93);
  block(board, trim, [1.79,1.10,.122], [0,0,0], .062);
  block(board, greenDark, [1.63,.94,.070], [0,0,.079], .030);
  block(board, green, [1.49,.81,.009], [0,0,.121], .022);
  const title = object(board, new T.PlaneGeometry(.62,.33), paperLabel('공용 게시판', []), -.34,.23,.134);
  title.rotation.z = -.018;
  const left = object(board, new T.PlaneGeometry(.55,.5), paperLabel('분리배출', ['품목별로 모아 주세요.'], '#eee2c9'), -.36,-.145,.139);
  left.rotation.z = .025;
  const right = object(board, new T.PlaneGeometry(.59,.60), paperLabel('자전거', ['거치대에 두어요.'], '#e6d2bb'), .349,-.061,.139);
  right.rotation.z = -.064;
  for (const [x, y] of [[-.35,.35],[-.36,.082],[.339,.213]]) oval(board, churchWhite, [.021,.020,.013], [x,y,.154]);
  block(scene, trim, [1.84,.156,.61], [-.83,.297,-1.63], .045);
  for (const side of [-1, 1]) block(scene, trim, [.12,.307,.48], [-.83 + side * .72,.176,-1.60], .030);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const at = [-1.76 + c * .28,.611 + r * .207,-1.916];
    block(scene, green, [.267,.188,.18], at, .028);
    block(scene, greenDark, [.128,.015,.012], [at[0],at[1]+.035,-1.813], .006);
  }
  const stair = [.87,1.84];
  for (let step = 0; step < 5; step++) {
    const height = .18 * (step + 1);
    block(scene, cream, [1.33,height,.33], [1.33,height / 2 + .061,-.28 - step * .319], .035);
  }
  tube(scene, greenDark, [[stair[0],.212,-.16],[stair[0],.84,-.16],[stair[0],1.14,-.79],[stair[0],1.56,-1.52]], .032);
  tube(scene, greenDark, [[stair[0],.67,-.92],[stair[0],1.245,-.92]], .029);
  const metalDoor = group(scene, -2.08, 1.11, -.72);
  metalDoor.rotation.y = Math.PI / 2;
  block(metalDoor, green, [1.0,2.05,.102], [0,0,0], .048);
  block(metalDoor, greenDark, [.78,1.83,.046], [0,0,.068], .039);
  block(metalDoor, hardware, [.043,.143,.052], [.289,-.112,.116], .017);
  block(scene, greenDark, [1.13,.020,.52], [0,.082,1.81], .010);
  planter(scene, -1.72,-1.43,.54);
  // A warm light near the open entrance softens the surfaces facing the camera.
  const lamp = new T.PointLight('#ffe3bc', 11, 6, 2);
  lamp.position.set(-.90,2.61,1.31);
  scene.add(lamp);
  return scene;
}

export function chapterInterior(id) {
  if (id === 'home') return insideScene();
  const scene = new T.Scene();
  scene.background = new T.Color('#c9bdb6');
  lights(scene, true);
  const palette = { office:['#d9d0ba','#88a09a'], faculty:['#d7c5b6','#987e76'], hall:['#d0d2be','#91a086'], cafe:['#e0cfbd','#ab887a'] }[id];
  const wall = clay(palette[0]), highlight = clay(palette[1]), wood = clay('#b5937b'), floor = clay('#c4ad9e');
  const [w,d] = [4.72,5.82];
  block(scene,wall,[w,3.01,.17],[0,1.48,-2.17],.045);
  for (const side of [-1,1]) block(scene,wall,[.17,3.01,d],[side*2.33,1.47,.64],.04);
  block(scene,wall,[w,.135,d],[0,2.98,.64],.04).castShadow=false;
  block(scene,floor,[w,.17,d],[0,-.087,.64],.045);
  block(scene,highlight,[4.52,.23,.083],[0,.22,-2.06],.027);
  if (id === 'office') {
    block(scene,highlight,[3.46,.78,.71],[0,.42,-.81],.073);
    block(scene,churchWhite,[3.53,.083,.84],[0,.837,-.82],.032);
    const window = object(scene,new T.PlaneGeometry(1.58,.525),paperLabel('민원 창구',[]),0,2.26,-2.067);
    window.castShadow=false;
    block(scene,hardware,[.57,.027,.29],[.83,.895,-.76],.015);
    block(scene,darkGlass,[.41,.31,.071],[-.78,1.010,-1.068],.017).rotation.y=.18;
  }
  if (id === 'faculty') {
    block(scene,wood,[2.15,.145,.81],[.45,.73,-.86],.045);
    for (const x of [-.52,1.43]) block(scene,wood,[.13,.65,.69],[x,.345,-.85],.036);
    block(scene,highlight,[1.06,1.80,.42],[-1.54,.94,-1.84],.055);
    for (let row=0;row<3;row++) {
      block(scene, wood,[1.03,.071,.52],[-1.54,.383+row*.51,-1.78],.027);
      for (let j=0;j<6;j++) block(scene,[churchWhite,highlight,jade,ledge][j%4],[.093,.23+.028*(j%4),.25],[-1.94+j*.147,.53+row*.51,-1.69],.009);
    }
    block(scene,churchWhite,[.50,.029,.44],[.28,.816,-.56],.014);
  }
  if (id === 'hall') {
    for (const [x,title,tone] of [[-.86,'학생회관', '#ede1c9'], [.86,'동네 문화','#ebd7d2']]) {
      block(scene,wood,[1.52,.97,.126],[x,1.55,-2.04],.052);
      block(scene,highlight,[1.37,.83,.047],[x,1.55,-1.955],.025);
      object(scene,new T.PlaneGeometry(1.12,.70),paperLabel(title,['소식과 행사'],tone),x,1.55,-1.923);
    }
    block(scene,wood,[2.80,.13,.58],[0,.35,-1.54],.04);
    for (const x of [ -1.1, 1.1]) block(scene,highlight,[.14,.35,.43],[x,.19,-1.54],.035);
  }
  if (id === 'cafe') {
    windowFrame(scene,0,1.82,-2.03,1.64,.84);
    const table = object(scene,new T.CylinderGeometry(.61,.61,.081,32),wood,0,.65,-.42);
    table.receiveShadow=true;
    object(scene,new T.CylinderGeometry(.102,.171,.62,24),highlight,0,.31,-.42);
    for (const x of [-.23,.23]) {
      object(scene,new T.CylinderGeometry(.075,.064,.105,18),churchWhite,x,.744,-.48);
      oval(scene,soil,[.060,.005,.060],[x,.801,-.48]);
    }
    block(scene,highlight,[.57,.81,1.52],[-1.96,.42,-.55],.05);
    block(scene,wood,[.66,.12,1.53],[-1.93,.85,-.55],.044);
  }
  planter(scene,1.84,-1.68,.64);
  const lamp = new T.PointLight('#ffe3bc', 7, 6, 2);
  lamp.position.set(.1,2.59,.54);
  scene.add(lamp);
  return scene;
}
