export function introFrame(timeline, time) {
  const { captions, lock, title } = timeline;
  const onLock = lock.start <= time && time < lock.end;
  return {
    caption: captions.find(({ start, end }) => start <= time && time < end)?.text ?? '',
    lock: onLock,
    notices: onLock ? lock.notices.filter(({ at }) => at <= time) : [],
    title: time >= title.start,
  };
}
