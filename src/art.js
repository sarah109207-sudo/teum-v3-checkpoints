const paths = {
  messages: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 10h1m3 0h1m3 0h1"/>',
  photos: '<path d="M4 6h4l1.5-2h5L16 6h4v13H4z"/><circle cx="12" cy="12.5" r="3.5"/><path d="M17.5 9h.2"/>',
  money: '<path d="M5 5h14v14H5zM8 15l3-3 2 1 3-4"/><path d="M14 9h2v2"/>',
  notes: '<path d="M7 4h11v16H7zM4 7h5M4 12h5M4 17h5m2-8h4m-4 4h4m-4 4h2"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5m-9.5-12v5m-2.5-2.5h5"/>',
  map: '<path d="m3.5 7 5-3 7 3 5-3v13l-5 3-7-3-5 3zM8.5 4v13m7-10v13"/><path d="m11 10 2 1m-2 2 2 1"/>',
  news: '<path d="M5 4h14v16H5zM8 8h8M8 16h8m-8-4h3m3 0h2"/>',
  teum: '<path d="M7 5h10M7 8h6m-8 4h14m-8 3h2v5h-2zM18 3v4m-2-2h4"/>',
  sun: '<path d="M3 17h18m-15-3a6 6 0 0 1 12 0M12 3v3M4 7l2 2m14-2-2 2"/>',
  moon: '<path d="M19 15.5A8 8 0 0 1 8.5 5 8 8 0 1 0 19 15.5ZM17 4v6m-3-3h6"/>',
  lock: '<rect x="6.5" y="10" width="11" height="9" rx="2"/><path d="M9 10V8a3 3 0 0 1 6 0v2m-3 4v1"/>',
  arrow: '<path d="m10 6 6 6-6 6"/>', back: '<path d="m14 6-6 6 6 6"/>', down: '<path d="m6 10 6 6 6-6"/>',
  up: '<path d="m6 14 6-6 6 6"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  journal: '<path d="M4 5h6l2 2 2-2h6v13h-6l-2 2-2-2H4zm8 2v13"/>',
  home: '<path d="m4 11 8-7 8 7M6 10v10h12V10m-8 10v-5h4v5"/>',
  sparkle: '<path d="M12 2c0 6-3 10-9 10 6 0 9 4 9 10 0-6 3-10 9-10-6 0-9-4-9-10Z"/>',
  quest: '<path d="m12 3 8 5v8l-8 5-8-5V8zM12 7v6m0 3v.1"/>',
  bag: '<path d="M5 8h14l1 11H4zm4 0V6a3 3 0 0 1 6 0v2"/>',
  bus: '<rect x="5" y="4" width="14" height="14" rx="3"/><path d="M5 11h14M7 18v2m10-2v2M8 15h1m6 0h1"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zm10 2v1m0 2v1m0 2v.1"/>',
  pin: '<path d="M18 10c0 4-6 9-6 9s-6-5-6-9a6 6 0 0 1 12 0Z"/><circle cx="12" cy="10" r="1.7"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  butterfly: '<path d="M12 12C10 4 2 3 3 9c0 3 3 4 6 5-5 0-5 7-1 6 2 0 3-3 4-6 1 3 2 6 4 6 4 1 4-6-1-6 3-1 6-2 6-5 1-6-7-5-9 3Z"/>',
  mail: '<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>',
};

const icon = (name, size = 24) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.sparkle}</svg>`;

function avatar(id, size = 44) {
  const palettes = {
    yuri: ['#efb6a2', '#974738', '#ffe3c9', '#674033'],
    mom: ['#f4d38c', '#8e5943', '#f8d6a6', '#3e3629'],
    moon: ['#8bc5b7', '#2f6966', '#f5d3b4', '#23383f'],
    me: ['#d7d0b5', '#536e68', '#f3cfaa', '#34353d'],
  };
  const [back, shirt, skin, hair] = palettes[id];
  const cut = {
    yuri: '<path d="M13 25c-4-13 3-20 13-19 9 0 15 8 12 21l-6 3-1-12c-6 4-11 4-16 2l1 8z"/>',
    mom: '<path d="M12 26C7 13 15 7 24 8c12-4 18 4 15 18l-5 2-1-10c-6 3-13 4-18 2l1 9z"/><circle cx="34" cy="10" r="5"/>',
    moon: '<path d="M13 24C8 11 19 5 26 8c7-4 15 2 12 12l-4 7-2-10c-6 4-10 3-16 2l1 6z"/>',
    me: '<path d="M13 23C8 11 16 6 24 7c9-2 16 4 15 13l-5 7-2-10-5 4 1-5-11 5v6z"/>',
  };
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 50 50" class="avatar">
    <rect width="50" height="50" rx="16" fill="${back}"/><path d="M8 50c0-9 8-15 17-15s17 6 17 15" fill="${shirt}"/>
    <path d="M12 11h4m-2-2v4m26 21h4m-2-2v4" stroke="#ffeed8" stroke-width="1.3"/>
    <circle cx="25" cy="24" r="12" fill="${skin}"/><g fill="${hair}">${cut[id]}</g>
    <path d="M20 25v1m10-1v1m-7 4q2 2 4 0" stroke="#483039" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M17 28h2m12 0h2" stroke="#dc7f73" stroke-width="1.3" stroke-linecap="round"/>
    ${id === 'moon' ? '<path d="M16 24h8v5h-7zm10 0h8l-1 5h-7zm-2 1h2" stroke="#24323e" fill="none"/>' : ''}
    ${id === 'yuri' ? '<path d="m30 14 4 4m-2-5 4 4" stroke="#ffce80" stroke-width="1.3"/>' : ''}
  </svg>`;
}

function character({ tired = false, future = false, seated = false, look = game.profile } = {}) {
  const face = Object.hasOwn(faces, look.face) ? look.face : 'basic';
  const outfit = Object.hasOwn(outfits, look.outfit) ? look.outfit : 'sage';
  const sweater = outfits[outfit][1];
  return `<g stroke="#332d38" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" data-face="${face}" data-outfit="${outfit}" data-expression="${tired ? 'tired' : 'rest'}">
    <ellipse class="hana-shadow" cx="46" cy="93" rx="27" ry="7" fill="#242439" opacity=".28" stroke="none"/>
    <path class="hana-trousers" d="M30 77h33l2 12-11 4-9-3-8 3-12-3z" fill="#51526a"/>
    <path class="shoe shoe-left" d="M29 89q-10 0-10 6h16l4-5" fill="#f6e9ca"/><path class="shoe shoe-right" d="M55 90q11-1 12 5H52z" fill="#f6e9ca"/>
    <path d="M23 63q6-10 24-10t23 9l-3 22-19 5-26-6z" fill="${sweater}"/>
    <path class="plain-arms" d="M23 65q-10 6-8 13l8 3 6-8m37-10q7 2 11 10l-5 7-8-6" fill="${sweater}"/>
    <path d="M36 61q11 8 22-2m-32 22 40 2" fill="none" stroke="#c6d3ad"/>
    <g class="hana-head">
    <path d="M23 42q-8-6-10 3t8 13m47-18q9-5 9 4t-10 12" fill="#eac39f"/>
    <path d="M18 37q0-23 29-24 27 0 26 28l-5 15q-5 12-22 12-17 0-25-14z" fill="#f1ccaa"/>
    <path d="M18 46C6 31 17 13 29 10c0-4 8-8 13-5 13-7 31 1 32 8 8 7 8 19-3 33l-6-14-4 4-2-13-15 11 2-8-18 12-3-6-4 17z" fill="#393644"/>
    <path d="M21 25c5-10 16-13 25-14m3 5 12-5" fill="none" stroke="#686071"/>
    <path d="M27 53h5m28 0h5" stroke="#dc8b80" stroke-width="2.4"/>
    <path class="hana-eye" d="M34 45v${tired ? 1 : 3}m23-${tired ? 1 : 3}v${tired ? 1 : 3}" fill="none"/>
    <path class="hana-mouth" d="${tired ? 'M42 55q4-2 8 0' : 'M42 54q4 4 8 0'}" fill="none"/>
    <path class="hana-worried" d="m29 42 7 2m19 0 7-2m-20 14q4-6 8 0" fill="none"/>
    <path class="hana-delighted" d="M31 47q3-4 6 0m17 0q3-4 6 0M41 53h10q-4 7-10 0Z" fill="#a45858"/>
    <path class="hana-sleep-eyes" d="M30 46q4 4 8 0m14 0q4 4 8 0m-18 9h7" fill="none"/>
    ${face === 'glasses' ? '<path d="M26 42h15l-1 10H28zm24 0h15l-2 10H51zm-9 4h9" fill="none"/>' : ''}
    ${face === 'freckles' ? '<path d="M29 51h.1m4 1h.1m-1 4h.1m24-4h.1m4-1h.1m-1 4h.1" stroke="#9a605d"/>' : ''}
    </g>
    ${seated ? '<path d="M22 72q15 5 26 2 13-5 23-2v16l-22 7-28-8z" fill="#657f95"/><path d="m28 81 23 6 14-5" fill="none" stroke="#a6bdcb"/>' : ''}
  </g>`;
}

function city(future) {
  const buildings = [
    [4, 124, 56, 83], [52, 100, 35, 110], [87, 131, 43, 77],
    [118, 111, 31, 96], [149, 143, 23, 69], [170, 88, 32, 116],
  ];
  return `<path d="M0 137 22 120l19 4 25-19 34 18 20-14 14 7 27-37 40 32v104H0Z" fill="${future ? '#48627c' : '#ad6e6d'}"/>
    <path d="M0 160c46-32 62-25 83-16s53 12 117-22v88H0Z" fill="${future ? '#324962' : '#754c60'}"/>
    ${buildings.map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${(future ? ['#33425c', '#263954', '#3f536c'] : ['#755164', '#563c56', '#866077'])[i % 3]}"/>
      <path d="M${x + 3} ${y}h${w - 6}" stroke="#fff4df" opacity=".44"/>
      ${[0, 1, 2, 3].map(row => [0, 1, 2].map(col => {
        const lit = (i + row * 3 + col * 2) % 5 < 2;
        const fill = lit ? (future ? '#b6dfe2' : '#ffd083') : (future ? '#607789' : '#a7767b');
        return `<rect ${lit ? 'class="city-lights"' : ''} x="${x + 4 + col * (w - 4) / 3}" y="${y + 12 + row * 13}" width="${Math.max(3, w / 7)}" height="4" rx=".6" fill="${fill}"/>`;
      }).join('')).join('')}`).join('')}
    <path d="M0 112q40 26 110 46t95 9M0 123q42 27 110 43t95 8m-113-24v52m-7-49h17" stroke="${future ? '#223146' : '#51394c'}" stroke-width="1.4" fill="none"/>
    <path d="M0 197q106-22 200 0v19H0Z" fill="${future ? '#253752' : '#66415a'}"/>`;
}

function room(future, { mood, objects }, interactive = false) {
  const cold = future || mood === 'tired';
  const tired = mood === 'tired';
  const cozy = mood === 'good';
  const movingOut = future && objects.includes('packed-box');
  const colors = cold
    ? ['#353d57', '#273148', '#3a435d', '#6f9caf', '#64738a', '#3c435f', '#232d44', '#899baf', '#515678']
    : ['#986359', '#774a50', '#b7876d', '#e9b277', '#a56b60', '#67505b', '#503e52', '#ffe2ac', '#97706f'];
  const [wall, side, floor, light, desk, bed, edge, glow, rug] = colors;
  const props = {
    notice: '<path d="m79 279 52-7 10 11-54 9zm0-5 41-9 10 12-42 8" fill="#dcd3ba" stroke="#797084"/><path d="m91 275 25-6m-21 10 23-5" stroke="#7c6b78"/>',
    prints: '<g transform="translate(45 148) rotate(-9)"><rect width="23" height="28" rx="1" fill="#f8dfad"/><path d="M3 5h17v16H3Z" fill="#815e75"/><path d="M3 19l8-7 9 7v2H3" fill="#d79e8a"/><circle cx="16" cy="9" r="2.5" fill="#ffe0a1"/></g><g transform="translate(69 150) rotate(8)"><rect width="21" height="28" rx="1" fill="#eacfad"/><path d="M3 5h15v16H3Z" fill="#759187"/><path d="m4 19 9-8 5 8" fill="#45686b"/></g>',
    frame: '<g transform="translate(108 172) rotate(7)"><rect width="28" height="34" rx="2" fill="#573c4a"/><rect x="3" y="3" width="22" height="27" fill="#e5bd8f"/><path d="M5 29q1-11 9-11t9 11" fill="#557b6b"/><circle cx="10" cy="16" r="5" fill="#99636d"/><circle cx="18" cy="13" r="5" fill="#645062"/></g>',
    lunch: '<g transform="translate(76 327)"><ellipse cx="20" cy="24" rx="20" ry="5" fill="#3f3447" opacity=".25"/><path d="M3 10h31l-2 13H7z" fill="#ac766c" stroke="#583d4c"/><rect x="0" y="5" width="37" height="9" rx="4" fill="#efb8a0" stroke="#583d4c"/><path d="M11 7h15" stroke="#fff0cc" stroke-width="1.7"/></g>',
    sticker: '<g transform="translate(302 407) rotate(10)"><rect width="21" height="24" rx="3" fill="#d9ce9e"/><path d="M10 4q0 8 6 8-6 0-6 8 0-8-6-8 6 0 6-8z" fill="#577b71"/></g>',
    receipt: '<path d="m172 316 21-6 8 28-5-2-2 4-5-2-3 4-5-2z" fill="#f4e2b6" stroke="#795e6c"/><path d="m179 322 12-3m-10 8 11-3" stroke="#896776"/>',
  };
  const marks = { 'campus-postcard': 'photos', 'two-aprons': 'bag', 'cat-sketch': 'photos', 'refund-email': 'mail', umbrellas: 'sun', 'call-stub': 'messages', 'unopened-envelope': 'mail', 'paid-clip': 'check', 'empty-frame': 'photos', 'project-drive': 'notes', 'blank-album': 'journal', 'unpaid-bill': 'notes', 'bus-card': 'map' };
  const shaped = {
    'campus-postcard': '<g transform="translate(195 110) rotate(-7)"><rect width="40" height="30" rx="2" fill="#d5c6b9" stroke="#32394d"/><rect x="3" y="3" width="34" height="21" rx="1" fill="#708d9e"/><path d="m7 21 9-9 5 4 11-9v14z" fill="#45574e"/><path d="M12 11h13v9H12z" fill="#e3c5a7"/><path d="M15 14h7m-7 3h6" stroke="#5c605e"/></g>',
    'two-aprons': '<g transform="translate(32 209)" stroke="#36394c" stroke-width="1.4"><path d="m6 2 13 1 3 12 5 18-24 1L7 14Z" fill="#8b9fb1"/><path d="m6 2q6-9 13 1" fill="none"/><path d="m19 7 13-1 5 11 7 15-23 5-1-18Z" fill="#b19f98"/><path d="m19 7q5-10 13-1M26 20l9-2 1 6-9 2z" fill="none"/></g>',
    'packed-box': `${moveBox(324, 350, 1.22)}${moveBox(322, 289, 1)}${moveBox(267, 398, 1.33)}${moveBox(344, 432, .79)}`,
    'second-slippers': '<g transform="translate(221 406)" stroke="#2c3952" stroke-width="2.4"><ellipse cx="42" cy="32" rx="41" ry="11" fill="#242d48" opacity=".5"/><path d="M1 24 12 2Q29-8 39 5l-5 25q-18 14-33-6Z" fill="#f0b78b"/><path d="M44 31 54 9Q71 0 82 14l-6 25q-19 13-32-8Z" fill="#bddbd3"/><path d="m6 17 28 8m15-1 27 10" fill="none" stroke="#394a62" stroke-width="4"/><path d="m14 8 13-2m27 13 14-5" stroke="#fff0d5" fill="none"/></g>',
    'empty-lunch': '<g stroke="#293451" stroke-width="2.4"><ellipse cx="86" cy="371" rx="37" ry="9" fill="#282e47" opacity=".5"/><path d="M56 345l57 1-3 22q-20 12-47 1z" fill="#db9c8f"/><ellipse cx="85" cy="345" rx="32" ry="12" fill="#f4baa6"/><ellipse cx="85" cy="345" rx="24" ry="7" fill="#646575"/><path d="m42 334 2-21q29-19 52-2l2 15-35 7z" fill="#e2a894"/><path d="m52 318 32-5" stroke="#fff0d5"/></g>',
  };
  for (const id of ['work-desk', 'closed-monitor']) {
    const on = id === 'work-desk';
    shaped[id] = `<g transform="translate(37 197)" data-monitor="${on ? 'on' : 'off'}" stroke="#1c2c43" stroke-width="3">
      ${on ? '<path d="M24 36h75l34 57-122 9z" fill="#82ecf2" opacity=".24" stroke="none"/>' : ''}
      <path d="M46 69v10l-18 7 52-2-17-6V64z" fill="#8199a7"/>
      <path d="m6 10 102-9v62L6 73z" fill="#25364e"/><path d="m13 16 88-9v49L13 65z" fill="${on ? '#83deeb' : '#182239'}" stroke="${on ? '#c1edf0' : '#596981'}"/>
      ${on ? '<path d="m23 45 16-12 11 7 15-17 23 10v16l-65 7z" fill="#d6f8e5" stroke="none"/><path d="m25 48 21-3m20-5 20-5m-31 20 34-5" stroke="#377a99" stroke-width="2"/>' : '<path d="m18 42 51-27m-42 34 56-29" stroke="#35435b" stroke-width="2"/>'}
      <circle cx="95" cy="61" r="2.5" fill="${on ? '#a4fce6' : '#ed9877'}" stroke="none"/></g>`;
  }
  const prop = id => props[id] || shaped[id] || `<g transform="translate(${roomHits[id][0] - 12} ${roomHits[id][1] - 13}) rotate(-6)"><rect width="25" height="26" rx="3" fill="${light}" stroke="${edge}"/><g transform="translate(4 4)" color="${edge}">${icon(marks[id], 17)}</g></g>`;
  const added = future && interactive ? ui.roomDiff.added : [];
  const removed = future && interactive ? ui.roomDiff.removed.filter(id => !objects.includes(id)) : [];
  const visibleProps = objects.filter(id => id !== 'closed-monitor' || !objects.includes('work-desk'));
  const quietMonitor = future && !visibleProps.some(id => id === 'work-desk' || id === 'closed-monitor');
  const changed = [...added, ...removed].filter(id => roomHits[id]);
  return `<svg class="room-art" data-packed="${movingOut}" data-future="${future}" viewBox="0 0 390 500" aria-label="${future ? '1년 뒤 ' : ''}${html(game.profile.name)}의 자취방" role="${interactive ? 'group' : 'img'}">
    <defs>
      <linearGradient id="room-window" x2="0" y2="1"><stop class="room-sky-high" stop-color="${cold ? '#232e50' : '#9e6280'}"/><stop class="room-sky-low" offset="1" stop-color="${cold ? '#8aadc0' : '#f5a178'}"/></linearGradient>
      <radialGradient id="room-light"><stop stop-color="${glow}" stop-opacity=".7"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
      <radialGradient id="room-vignette"><stop offset=".55" stop-color="#17192a" stop-opacity="0"/><stop offset="1" stop-color="#17192a" stop-opacity=".55"/></radialGradient>
      <pattern id="room-weave" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 1h8M2 5h4" stroke="#fff0d1" stroke-opacity=".16" stroke-width=".6"/></pattern>
      <clipPath id="room-view"><rect width="200" height="165" rx="2"/></clipPath>
    </defs>
    <path d="M0 0h390v500H0z" fill="${wall}"/>
    <path d="M0 36 63 70v253L0 388Z" fill="${side}"/><path d="m333 67 57-39v367l-57-58Z" fill="${side}"/>
    <path d="M0 374 61 318l268 8 61 69v105H0Z" fill="${floor}"/>
    <path d="m62 320-13 180m58-179-4 179m51-178 4 178m45-177 13 177m32-174 23 174m22-174 38 174m-331-83 390 6m-390 30 390 9m-368-81 343 6" stroke="#322a43" opacity=".26" fill="none"/>
    ${movingOut ? `<path d="M41 389l43-11 106 25-47 23z" fill="${rug}" stroke="${edge}" stroke-width="2"/><path d="m44 392 98 25 39-17" fill="none" stroke="${light}" opacity=".46"/>` : `
    <path d="M30 372q171-33 337 36l-55 54-250-8z" fill="${rug}" stroke="${edge}" stroke-width="2"/>
    <path d="M30 372q171-33 337 36l-55 54-250-8z" fill="url(#room-weave)"/>
    <path d="M39 376q150-25 318 34l-48 46-244-7Z" stroke="${glow}" stroke-dasharray="2 5" opacity=".65" fill="none"/>`}
    <g transform="translate(111 36)">
      <path d="M-9-12h214v188H-9z" fill="${edge}" opacity=".65"/>
      <g clip-path="url(#room-view)"><path d="M0 0h200v165H0z" fill="url(#room-window)"/>
        <circle class="room-sky-disc" cx="${cold ? 151 : 149}" cy="${cold ? 34 : 72}" r="${cold ? 11 : 24}" fill="${glow}"/>
        <circle cx="149" cy="72" r="52" fill="url(#room-light)" opacity=".45"/>
        <path d="M8 49h61m-49 5h29m77 5h64m-52 5h47m-162 26h59" opacity=".44" stroke="${glow}" stroke-width="1.8"/>
        <g transform="translate(0 -45)">${city(cold)}</g>
      </g>
      <path d="M1 1h198v164H1zM101 2v162M2 104h196" stroke="${edge}" fill="none" stroke-width="5"/>
      <path d="M-10 166h220l-7 6H-7z" fill="${light}" stroke="${edge}"/>
    </g>
    <path d="M89 25h243" stroke="${edge}" stroke-width="4" stroke-linecap="round"/>
    <path d="M92 26q5 70-5 166l27 7c-1-33 19-87 13-173Z" fill="${bed}" stroke="${edge}" stroke-width="2"/>
    <path d="M318 26q-8 60 4 88l-6 81 22-9-2-160Z" fill="${bed}" stroke="${edge}" stroke-width="2"/>
    <path d="M97 33q13 54-5 152m16-148q7 73-9 150m230-152 2 144" fill="none" stroke="${light}" opacity=".45"/>
    ${movingOut ? `<path d="M110 39h201v107l-48 15-40-22-36 18-43-20-35 14Z" fill="#232b40" stroke="${edge}" stroke-width="2"/><path d="M134 40v103m15-102 6 93m23-94 7 108m87-106 5 104m15-104 8 91" stroke="#4b5368" stroke-width="2" opacity=".7"/><path d="m204 47 6 91 10-49z" fill="#adbed0" opacity=".3"/>` : ''}
    <path class="room-glow" d="M72 343 112 232l153-38 59 147-119 108Z" fill="url(#room-light)" opacity="${tired ? '0' : '.62'}"/>
    <path class="room-morning-ray" d="m126 186 44 2 100 237-77-12Zm56 1 26-2 135 222-61 18Z" fill="#ffe8a8"/>
    <path d="m214 361 77 32 82-71-77-30Z" fill="${edge}" opacity=".38"/>
    <path d="M225 338v34m62-13v39m71-96v33" stroke="${edge}" stroke-width="6" stroke-linecap="round"/>
    <path d="M217 334q0-4 5-8l70-55q4-3 11-1l58 22q6 2 6 9v16l-76 66-73-29Z" fill="${bed}" stroke="${edge}" stroke-width="2"/>
    <path d="M218 335q-1-4 5-9l69-55q5-3 11-1l57 22q6 2 5 7l-74 64Z" fill="${light}" stroke="${edge}" stroke-width="2"/>
    <path d="M286 283q6-8 14-6l26 10q4 2 0 6l-17 13q-3 3-9 1l-25-10q-4-2 0-5Z" fill="${glow}" stroke="${edge}" stroke-width="1.6"/>
    <path d="M219 335l36-31q8-2 23 5l22 12 32-10 31-13-72 65-1 14-70-26Z" fill="${bed}" stroke="${edge}" stroke-width="1.5"/>
    <path d="M219 335l36-31q8-2 23 5l22 12 32-10 31-13-72 65Z" fill="url(#room-weave)"/>
    <path d="m223 336 68 25 69-60m-138 47 68 25m2-13v17" stroke="${glow}" opacity=".44" fill="none"/>
    <path d="M31 285 144 265l46 22-112 28z" fill="${desk}" stroke="${edge}" stroke-width="2"/>
    <path d="m31 285 47 30 112-28v9l-111 29-48-31Zm8 14v67l8 3 2-65m28 18-2 67 9 3 2-70m91-24-2 59 8 1 3-62" fill="${bed}" stroke="${edge}" stroke-width="2"/>
    <path d="m64 275 12-8 19 4-12 8z" fill="${edge}"/><path d="m76 272 4-38 16-12" stroke="${edge}" stroke-width="3" fill="none"/>
    <path d="M90 219q15-12 24 1l3 9-22 8Z" fill="${movingOut ? '#414a5e' : light}" stroke="${edge}" stroke-width="2"/><ellipse class="room-lamp" cx="106" cy="232" rx="11" ry="3" transform="rotate(-20 106 232)" fill="${tired ? '#343949' : glow}"/>
    ${!tired ? '<ellipse class="room-glow" cx="106" cy="254" rx="52" ry="38" fill="url(#room-light)"/>' : ''}
    ${!future && !interactive ? `<path d="m123 273 7-23 25-6-8 26z" fill="#374656" stroke="${edge}" stroke-width="2"/><path d="m127 269 6-16 18-4-5 17z" fill="${cold ? '#7696ad' : '#cf9b8c'}"/><path d="M122 273l25-4 13 8-25 6z" fill="${light}" stroke="${edge}" stroke-width="1.5"/>` : ''}
    ${cozy ? `<path d="m296 368 7-28 24 3-5 31z" fill="${light}" stroke="${edge}" stroke-width="2"/><path d="M308 351q-18-16-7-28 11 4 10 20 4-21 17-21 5 14-17 29" fill="#658f76" stroke="${edge}" stroke-width="1.5"/>` : ''}
    <path class="room-scene-tint" d="M0 0h390v500H0z"/>
    <path d="M0 0h390v500H0z" fill="url(#room-vignette)"/>
    ${quietMonitor ? shaped['closed-monitor'] : ''}
    ${visibleProps.map(id => `<g class="room-object-art ${added.includes(id) ? 'prop-arrived' : ''}" data-object-art="${id}">${prop(id)}</g>`).join('')}
    ${removed.filter(id => id !== 'closed-monitor').map(id => `<g class="prop-vanished" aria-hidden="true">${prop(id)}</g>`).join('')}
    ${changed.map(id => `<g class="prop-signal" aria-hidden="true" transform="translate(${roomHits[id][0]} ${roomHits[id][1] - 19})"><circle r="23"/><path d="M20-25v12m-6-6h12M-25-4v8m-4-4h8"/></g>`).join('')}
    ${interactive ? roomActor(future, tired || future) : `<g transform="translate(144 318)">${character({ tired: tired || future, future })}</g>`}
    ${roomObjects.filter(item => interactive && visibleProps.includes(item.id)).map(item => `<g class="room-point" role="button" tabindex="0" data-do="object" data-value="${item.id}" aria-label="${item.label}" transform="translate(${item.hit.join(' ')})"><rect x="-28" y="-28" width="56" height="56" rx="28" fill="transparent"/><circle cx="0" cy="0" r="8" fill="${edge}" stroke="${glow}" stroke-width="1"/><path d="M0-3v6m-3-3h6" stroke="${glow}" stroke-linecap="round"/></g>`).join('')}
  </svg>`;
}

function moveBox(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" stroke="#302c40" stroke-width="2" stroke-linejoin="round"><path d="M-45-17-7-40l47 19-38 22Z" fill="#d1a98b"/><path d="M-45-17 2 1v39l-47-18Z" fill="#a9826d"/><path d="M2 1 40-21v37L2 40Z" fill="#8e675a"/><path d="m-25-30 47 20v15l-9 5-1-16-46-19Z" fill="#ecd3aa" stroke="none"/><path d="m-35 1 25 9v12l-25-9Z" fill="#ecd9b9" stroke-width="1"/><path d="m-31 7 16 6" stroke="#88685d" stroke-width="1.2"/><path d="m28 10 4-8 4 4m-4-4v14" stroke="#eccea8" stroke-width="1.4" fill="none"/></g>`;
}

function cracks() {
  return `<svg class="cracks" preserveAspectRatio="none" viewBox="0 0 390 844" aria-hidden="true"><g fill="none" stroke="#bbd9f0" stroke-linecap="round">
    <path opacity=".31" stroke-width=".8" d="m388 30-29 43 4 48-25 37 4 34-29 37 10 43-31 65-9 37m82-253 27-28m-51 65-39-22-29-1-13-19m46 113 39-6 44 20m-67 31 43 27 25-3m-46 2 8 26m-62 12-26 21-35 4-22 26m-207 185 32-18 18-44 27-22 4-40m-41 112 24 27-1 41 25 30-3 29 27 35m-49-92-59 11m80 17 33-18 26 5m-64 41-24 24-18 49m4-213-15-29-29-24"/>
    <path opacity=".16" stroke-width="2" d="m390 33-29 40 4 47-25 39m50 86-44-20-39 6m-302 354 30-17 17-43m-20 45 23 28-1 39"/>
  </g></svg>`;
}
