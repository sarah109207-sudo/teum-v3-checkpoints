import * as T from 'three';
import { block, clay, group, loft, object, oval, surface, tube } from './model.mjs';

const materials = {
  skin: clay('#e5af91'), ear: clay('#ca8c74'), cheek: clay('#df9c83'), nose: clay('#e7ad90'),
  hair: clay('#4e4650'), lock: clay('#564d57'), gleam: clay('#5b515e'),
  white: clay('#f3e5da'), iris: clay('#443536'), brow: clay('#60484a'), lip: clay('#a45f59'),
  jacket: clay('#638582'), cuff: clay('#52716f'), lapel: clay('#6f948d'), seam: clay('#536d6a'), knit: clay('#e3d1b7'),
  pants: clay('#585966'), seamPants: clay('#6a6774'), sneaker: clay('#e8dcd0'), sole: clay('#b8aaa4'),
  bag: clay('#a66b56'), bagFlap: clay('#ba7961'), thread: clay('#d19b81'), metal: clay('#dac3a1'),
};

function cap() {
  const positions = [], indices = [], rings = 14, sides = 48;
  for (let row = 0; row <= rings; row++) {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 2 * Math.PI;
      const front = Math.max(0, Math.cos(a));
      const phi = (.004 + row / rings) * (1.9 - .86 * front + .035 * Math.sin(5 * a));
      positions.push(.279 * Math.sin(phi) * Math.sin(a), .029 + .291 * Math.cos(phi), -.009 + .265 * Math.sin(phi) * Math.cos(a));
      if (row < rings) {
        const current = row * sides + i, next = row * sides + (i + 1) % sides;
        indices.push(current, current + sides, next, next, current + sides, next + sides);
      }
    }
  }
  return surface(positions, indices);
}

function lock(parent, material, points, width) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const sections = 18, sides = 12, frame = curve.computeFrenetFrames(sections, false);
  const positions = [], indices = [];
  for (let j = 0; j <= sections; j++) {
    const t = j / sections, center = curve.getPointAt(t);
    const radius = width * (.045 + .955 * Math.sin(Math.PI * t) ** .62) * (1 - .27 * t);
    for (let i = 0; i < sides; i++) {
      const angle = 2 * Math.PI * i / sides;
      const point = center.clone().addScaledVector(frame.normals[j], Math.cos(angle) * radius)
        .addScaledVector(frame.binormals[j], Math.sin(angle) * radius * .78);
      positions.push(...point);
      if (j < sections) {
        const a = j * sides + i, b = j * sides + (i + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const mesh = object(parent, surface(positions, indices), material);
  return mesh;
}

function face(parent, m, appearance) {
  const head = group(parent, 0, .864, .018);
  head.scale.set(1.045, 1.06, 1.055);
  loft(head, m.skin, [
    [-.239, .006, .012, .056], [-.226, .098, .106, .056], [-.196, .146, .149, .041],
    [-.145, .188, .174, .026], [-.083, .221, .199, .014], [-.008, .243, .221],
    [.074, .246, .224], [.152, .233, .207], [.211, .204, .183], [.251, .157, .137], [.274, .066, .067], [.279, .004, .006],
  ]);
  const eyes = [];
  for (const side of [-1, 1]) {
    const ear = oval(head, m.skin, [.057, .074, .035], [side * .234, -.041, .002]);
    ear.rotation.z = side * -.22;
    oval(head, m.ear, [.024, .039, .009], [side * .266, -.041, .030]);
    const eye = group(head, side * .100, .045, .211);
    eye.rotation.y = side * .22;
    eyes.push(eye);
    oval(eye, m.brow, [.045, .032, .010], [0, .001, -.002]);
    oval(eye, m.white, [.040, .025, .010], [0, -.001, .004]);
    oval(eye, m.iris, [.023, .023, .008], [.003, -.001, .011]);
    oval(eye, m.white, [.006, .006, .004], [.010, .008, .018]);
    tube(eye, m.brow, [[-.039, .007, .004], [-.025, .021, .010], [.001, .024, .011], [.029, .014, .008], [.041, .003, .001]], .0039);
    tube(head, m.brow, [[side * .057, .113, .222], [side * .086, .124, .221], [side * .118, .126, .205], [side * .148, .113, .190]], .0065);
    oval(head, m.cheek, [.033, .014, .008], [side * .150, -.049, .182]).rotation.y = side * .42;
    const sideburn = oval(head, m.hair, [.033, .074, .039], [side * .212, .063, .110]);
    sideburn.rotation.z = side * -.32;
  }
  oval(head, m.nose, [.032, .046, .029], [0, -.008, .224]);
  oval(head, m.skin, [.031, .019, .023], [0, -.036, .240]);
  tube(head, m.lip, [[-.037, -.101, .218], [-.017, -.109, .225], [.010, -.108, .225], [.035, -.097, .218]], .004);
  oval(head, m.skin, [.023, .007, .012], [0, -.120, .220]);
  const mouth = oval(head, m.lip, [.022,.004,.007], [0,-.106,.226]);
  object(head, cap(), m.hair);
  const locks = [
    [[.027,.265,.143],[.003,.282,.195],[-.080,.249,.215],[-.156,.181,.214],[-.147,.124,.192]],
    [[.010,.275,.124],[-.059,.300,.144],[-.153,.259,.176],[-.197,.178,.180],[-.185,.136,.158]],
    [[-.027,.280,.070],[-.131,.292,.085],[-.202,.236,.142],[-.223,.136,.148]],
    [[.029,.282,.112],[.094,.295,.153],[.159,.255,.204],[.191,.185,.191],[.183,.134,.168]],
    [[.047,.280,.022],[.148,.285,.069],[.224,.231,.124],[.231,.127,.122]],
    [[.015,.294,-.064],[.089,.295,-.132],[.171,.243,-.169],[.206,.138,-.169]],
  ];
  locks.forEach((points, i) => lock(head, i % 2 ? m.lock : m.gleam, points, i < 2 ? .048 : .040));
  if (appearance.hair === 'tie') {
    oval(head,m.hair,[.099,.141,.105],[-.031,-.027,-.250]).rotation.z = -.29;
    oval(head,m.lock,[.071,.066,.073],[-.024,.048,-.236]);
  }
  if (appearance.face === 'glasses') {
    const frame = clay('#584d50');
    for (const side of [-1,1]) tube(head,frame,[[side*.047,.059,.240],[side*.063,.087,.245],[side*.114,.088,.232],[side*.155,.066,.212],[side*.150,.015,.214],[side*.102,.002,.235],[side*.051,.020,.243],[side*.047,.059,.240]],.0052);
    tube(head,frame,[[-.048,.050,.243],[0,.056,.249],[.048,.050,.243]],.0052);
  }
  if (appearance.face === 'freckles') for (const side of [-1,1]) for (let i=0;i<3;i++) {
    oval(head,m.brow,[.005,.004,.003],[side*(.117 + i*.013), -.033 - i*.012,.208 - i*.010]);
  }
  return { head, eyes, mouth };
}

function arm(parent, side, m) {
  const shoulder = group(parent, side * .202, .469, -.003);
  shoulder.rotation.z = side * .14;
  loft(shoulder, m.jacket, [[-.260,.055,.061],[-.219,.078,.073],[-.153,.083,.082],[-.067,.095,.090],[.011,.089,.082],[.040,.052,.052],[.049,.005,.005]]);
  const elbow = group(shoulder, 0, -.231, .005);
  loft(elbow, m.jacket, [[-.202,.048,.055],[-.155,.064,.065],[-.085,.074,.076],[-.021,.075,.076],[.027,.063,.060],[.045,.014,.014]]);
  loft(elbow, m.cuff, [[-.211,.049,.056],[-.198,.054,.057],[-.166,.058,.060],[-.160,.053,.055]]);
  oval(elbow, m.skin, [.055,.075,.046], [0,-.239,.005]).rotation.x = -.16;
  oval(elbow, m.skin, [.024,.046,.024], [-side * .037,-.224,.034]).rotation.z = side * .28;
  return { shoulder, elbow };
}

function leg(parent, side) {
  const m = materials;
  const hip = group(parent, side * .106, .858, -.014);
  loft(hip, m.pants, [[-.399,.080,.073],[-.347,.096,.090],[-.190,.106,.103],[-.053,.112,.109],[.046,.107,.098],[.081,.047,.044]]);
  const knee = group(hip, 0, -.362, 0);
  loft(knee, m.pants, [[-.328,.075,.076],[-.305,.091,.091],[-.207,.087,.085],[-.109,.091,.088],[-.011,.100,.086],[.030,.071,.063],[.046,.006,.004]]);
  loft(knee, m.seamPants, [[-.335,.073,.076],[-.323,.085,.083],[-.299,.089,.084],[-.293,.084,.082]]);
  const shoe = group(knee, 0, -.346, .037);
  block(shoe, m.sole, [.183,.038,.272], [0,-.111,.030], .016);
  block(shoe, m.sneaker, [.177,.075,.264], [0,-.076,.033], .030);
  oval(shoe, m.sneaker, [.075,.062,.086], [0,-.052,-.018]);
  for (let i = 0; i < 3; i++) tube(shoe, m.knit, [[-.032,-.024 - i * .005,.018 + i * .023],[0,-.016 - i * .005,.021 + i * .023],[.033,-.026 - i * .005,.022 + i * .023]], .005);
  return { hip, knee, shoe };
}

export function createAvatar(parent, appearance = {}) {
  const m = {...materials}, root = group(parent), body = group(root, 0, .776);
  if (appearance.coat) {
    const color = new T.Color(appearance.coat);
    m.jacket = clay(color);
    m.cuff = clay(color.clone().multiplyScalar(.76));
    m.lapel = clay(color.clone().multiplyScalar(1.16));
    m.seam = clay(color.clone().multiplyScalar(.72));
  }
  if (appearance.hair === 'gray') Object.assign(m,{hair:clay('#827a7e'), lock:clay('#928890'), gleam:clay('#9d9296')});
  loft(body, m.jacket, [[-.026,.180,.115],[-.004,.224,.132],[.124,.224,.145],[.299,.209,.135],[.440,.242,.132],[.485,.213,.116],[.535,.136,.092],[.546,.013,.012]]);
  loft(body, m.knit, [[.022,.054,.043,.110],[.060,.104,.048,.109],[.255,.087,.051,.119],[.440,.080,.050,.104],[.508,.117,.047,.088],[.528,.062,.041,.072]]);
  oval(body, m.skin, [.092,.109,.077], [0,.560,.006]);
  for (const side of [-1, 1]) {
    tube(body, m.lapel, [[side*.064,.504,.155],[side*.095,.447,.154],[side*.110,.371,.146],[side*.085,.281,.152],[side*.079,.052,.147]], .021);
    block(body, m.cuff, [.081,.016,.017], [side*.150,.187,.129], .005).rotation.z = side * -.11;
    tube(body, m.seam, [[side*.226,.440,.056],[side*.212,.288,.088],[side*.199,.096,.101]], .0035);
  }
  for (const y of [.124,.204,.291]) oval(body, m.metal, [.007,.007,.004], [.093,y,.16]);
  const { head, eyes, mouth } = face(body, m, appearance);
  const arms = [-1, 1].map(side => arm(body, side, m));
  const legs = [-1, 1].map(side => leg(root, side));
  tube(body, m.bagFlap, [[.162,.522,.079],[.156,.486,.159],[.075,.357,.177],[-.052,.217,.176],[-.231,.080,.106]], .018, 10);
  tube(body, m.bagFlap, [[.162,.522,.079],[.169,.520,-.027],[.090,.430,-.128],[-.063,.268,-.150],[-.225,.100,-.087],[-.240,.055,.010]], .018, 10);
  const bag = group(body, -.239, .087, .066);
  bag.rotation.z = -.14;
  block(bag, m.bag, [.229,.229,.123], [-.038,-.032,.022], .032);
  block(bag, m.bagFlap, [.227,.114,.049], [-.039,.017,.084], .026);
  block(bag, m.thread, [.030,.044,.013], [-.043,-.028,.111], .009);
  oval(bag, m.metal, [.009,.009,.006], [-.043,-.038,.120]);
  let gait = 0, motion = 0;
  const measure = new T.Vector3();

  function projectedBounds(camera) {
    let left=1, right=-1, bottom=1, top=-1;
    root.updateWorldMatrix(true,true);
    root.traverse(mesh => {
      if (!mesh.isMesh || !mesh.visible) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const { min,max }=mesh.geometry.boundingBox;
      for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) {
        measure.set(x,y,z).applyMatrix4(mesh.matrixWorld).project(camera);
        left=Math.min(left,measure.x);right=Math.max(right,measure.x);
        bottom=Math.min(bottom,measure.y);top=Math.max(top,measure.y);
      }
    });
    return { x:(left+right+2)/4, width:(Math.min(right,1)-Math.max(left,-1))/2, height:(Math.min(top,1)-Math.max(bottom,-1))/2 };
  }

  function animate(delta, elapsed, moving, speaking = false) {
    motion = T.MathUtils.damp(motion, moving ? 1 : 0, 10, delta);
    gait += delta * 9.7 * motion;
    const wave = Math.sin(gait);
    body.position.y = .776 + Math.sin(elapsed * 2.5) * .006 * (1 - motion) + Math.abs(wave) * .022 * motion;
    body.rotation.z = wave * .026 * motion;
    body.rotation.x = .063 * motion;
    head.rotation.y = Math.sin(gait * .5) * .060 * motion;
    head.rotation.x = -.035 - .040 * motion + (speaking ? Math.sin(elapsed * 11) * .033 : 0);
    mouth.scale.y = speaking ? .008 + Math.abs(Math.sin(elapsed * 15)) * .011 : .004;
    bag.rotation.x = -.15 + wave * .15 * motion;
    arms.forEach(({ shoulder, elbow }, i) => {
      const side = i === 0 ? -1 : 1;
      shoulder.rotation.x = side * wave * .46 * motion - .025;
      elbow.rotation.x = -.12 - Math.max(0, -side * wave) * .37 * motion;
    });
    legs.forEach(({ hip, knee, shoe }, i) => {
      const side = i === 0 ? -1 : 1;
      hip.rotation.x = -side * wave * .49 * motion;
      knee.rotation.x = Math.max(0, -side * Math.cos(gait)) * .66 * motion;
      shoe.rotation.x = -.25 * knee.rotation.x;
    });
    const blink = elapsed % 4.25;
    for (const eye of eyes) eye.scale.y = blink > 4.08 ? Math.max(.085, Math.abs(blink - 4.165) / .085) : 1;
  }

  return { root, animate, projectedBounds };
}
