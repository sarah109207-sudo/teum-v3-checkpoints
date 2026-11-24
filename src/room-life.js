const roomTimes = [['night', '밤', '21:42'], ['dawn', '새벽', '02:17'], ['morning', '아침', '08:10']];
const roomTimeAt = key => roomTimes.find(([id]) => id === key);
const roomPlaces = {
  floor: [145, 322, 'idle'], desk: [76, 214, 'work'],
  bed: [234, 269, 'sleep'], window: [164, 256, 'stretch'],
};
const timePlaces = { night: 'desk', dawn: 'bed', morning: 'window' };

function roomActor(future, tired) {
  const sweater = Object.hasOwn(outfits, game.profile.outfit) ? outfits[game.profile.outfit][1] : outfits.sage[1];
  return `<g class="room-actor" role="button" tabindex="0" data-do="room-actor" aria-label="${html(game.profile.name)}에게 인사하기" data-pace="${tired && future ? 'slow' : 'easy'}" data-pose="idle" data-expression="rest" style="--actor-x:145px;--actor-y:322px">
    <rect x="5" y="0" width="84" height="105" fill="transparent" rx="13"/>
    <g class="actor-body"><g class="actor-pose">
      ${character({ future, tired })}
      <g class="room-pose layer-stretch" stroke="#332d38" stroke-width="2" stroke-linejoin="round">
        <path d="M26 73q-10-4-15-18L7 38l9-3 8 18 9 10m28-3 12-12 8-16 8 4-7 22-13 18" fill="${sweater}"/><path d="m7 38-3-8q1-7 5-6l6 4 1 7m65-3 2-7q4-5 7-1l-1 12" fill="#e8c4a0"/>
      </g>
      <g class="room-pose layer-wave" stroke="#332d38" stroke-width="2" stroke-linejoin="round"><path d="m66 65 8-6 1-12 11 1-1 17-13 12" fill="${sweater}"/><path d="m75 48-2-6 2-6 3 3 2-8 3 0v8l4-6 3 1-3 14z" fill="#edc9a8"/></g>
      <g class="room-pose layer-laptop" stroke="#332d38" stroke-width="1.7" stroke-linejoin="round"><path d="m22 65 47-3-3 19-43 4z" fill="#516d79"/><path d="m28 68 35-2-2 10-33 3z" fill="#a9c8ca"/><path d="m23 85 43-4 12 5-47 6Z" fill="#968b91"/><path d="m40 74 13-1" stroke="#496774"/><path d="m23 79 9-1 1 4-8 2m36-7 7-1 1 4-7 2" fill="#edc9a8"/></g>
      <g class="room-pose layer-phone" stroke="#332d38" stroke-width="1.7" stroke-linejoin="round"><path d="m64 69 5-9 10 2-8 18-13 2-3-7z" fill="${sweater}"/><rect x="67" y="46" width="15" height="25" rx="3" transform="rotate(12 67 46)" fill="#333b52"/><path d="m69 50 8 2-3 12-8-2Z" fill="#b3e4dc"/><path d="m67 63 6 3-2 6-6-1-3-5z" fill="#edc9a8"/></g>
    </g><g class="room-pose layer-blanket"><path d="M-7 58q28-12 72 2l10 23-25 23-61-10-10-15Z" fill="${future ? '#587188' : '#8ca9a0'}" stroke="#303746" stroke-width="2"/><path d="M-12 66q31-9 79 2m-81 6q34-4 56 3m-59 9 64 11 26-19" fill="none" stroke="#d0e1d6" stroke-width="1.4" opacity=".65"/></g></g>
    <path class="room-pose layer-sigh" d="M68 51q7-4 12-2m-9 6q10-3 15 0" fill="none" stroke="#c4d8e8" stroke-width="1.6" stroke-linecap="round"/>
  </g>`;
}

function activateRoom(shell, { time, future, tired, reduce }) {
  const art = shell.querySelector('.room-art');
  const actor = art.querySelector('.room-actor');
  const speech = shell.querySelector('.room-speech');
  const automatic = () => !reduce && !document.hidden;
  const slow = future && tired;
  let mainPlace = timePlaces[time];
  let place = 'floor';
  let nextNotice = slow ? 'worry' : 'good';
  let motion = 0;
  let timer = 0;
  let messageTimer = 0;
  let objectMotion = null;
  let highlightedPoint = null;
  let waved = false;

  function speechLine(title, text) {
    speech.children[0].textContent = title;
    speech.children[1].textContent = text;
    speech.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => {
      speech.hidden = true;
      highlightedPoint?.classList.remove('is-glowing');
    }, 3850);
  }

  function pose(name) {
    actor.dataset.pose = name;
  }

  function stop() {
    clearTimeout(motion);
    clearTimeout(timer);
  }

  function move(target, after = () => {}) {
    clearTimeout(motion);
    const [x, y, action] = roomPlaces[target];
    const travel = reduce || place === target ? 0 : slow ? 2550 : 1540;
    actor.style.setProperty('--travel', `${travel}ms`);
    actor.dataset.direction = x < roomPlaces[place][0] ? 'left' : 'right';
    actor.style.setProperty('--actor-x', `${x}px`);
    actor.style.setProperty('--actor-y', `${y}px`);
    place = target;
    if (!travel) { pose(action); after(); return; }
    pose('walk');
    motion = setTimeout(() => { pose(action); after(); }, travel);
  }

  function visitAgain() {
    clearTimeout(timer);
    if (!automatic()) return;
    timer = setTimeout(() => {
      if (!automatic()) return;
      const other = { desk: 'window', window: 'bed', bed: 'desk' }[mainPlace];
      move(other, () => { timer = setTimeout(() => move(mainPlace, visitAgain), slow ? 6600 : 4000); });
    }, slow ? 15800 : 12300);
  }

  function settle() {
    actor.dataset.expression = 'rest';
    move(mainPlace, visitAgain);
  }

  function updateTime(next, manual) {
    stop();
    time = next;
    mainPlace = timePlaces[time];
    art.dataset.day = time;
    actor.dataset.expression = 'rest';
    if (manual || reduce) settle();
    else if (automatic()) {
      if (slow) timer = setTimeout(() => { pose('sigh'); timer = setTimeout(settle, 3700); }, 3600);
      else timer = setTimeout(() => { pose('tilt'); timer = setTimeout(settle, 1150); }, 3500);
    }
  }

  updateTime(time, false);
  return {
    setTime(next) { updateTime(next, true); },
    greet() {
      if (reduce) return;
      stop();
      actor.dataset.expression = 'good';
      waved = !waved;
      pose(waved ? 'wave' : 'hop');
      motion = setTimeout(settle, slow ? 1780 : 1250);
    },
    notify(title, line) {
      const type = nextNotice;
      nextNotice = type === 'good' ? 'worry' : 'good';
      speechLine(title, line);
      if (reduce) return;
      stop();
      pose('phone');
      actor.dataset.expression = type;
      motion = setTimeout(settle, slow ? 4600 : 3500);
    },
    remember(id) {
      const object = roomObjects.find(item => item.id === id);
      if (!object) return;
      speechLine(object.label, object.memory);
      const prop = art.querySelector(`[data-object-art="${id}"]`);
      highlightedPoint?.classList.remove('is-glowing');
      highlightedPoint = art.querySelector(`.room-point[data-value="${id}"]`);
      highlightedPoint?.classList.add('is-glowing');
      if (reduce || !prop) return;
      objectMotion?.cancel();
      actor.dataset.propMotion = 'yes';
      const motion = prop.animate([
        { transform: 'rotate(0)', filter: 'drop-shadow(0 0 0 transparent)' },
        { transform: 'rotate(-5deg)', filter: 'drop-shadow(0 0 7px #ffe3a1)' },
        { transform: 'rotate(4deg)', filter: 'drop-shadow(0 0 3px #ffc978)' },
        { transform: 'rotate(0)', filter: 'drop-shadow(0 0 0 transparent)' },
      ], { duration: 520, easing: 'ease-out' });
      objectMotion = motion;
      const resumeBlink = () => {
        if (objectMotion !== motion) return;
        delete actor.dataset.propMotion;
        highlightedPoint?.classList.remove('is-glowing');
      };
      void motion.finished.then(resumeBlink, resumeBlink);
    },
    destroy() { stop(); clearTimeout(messageTimer); objectMotion?.cancel(); },
  };
}
