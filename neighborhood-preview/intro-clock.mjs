const visibleAt = ({ start, end }, time) => start <= time && time < end;

export function introFrame(timeline, time) {
  const { captions, lock, message, diary, title } = timeline;
  const onLock = visibleAt(lock, time);
  return {
    caption: captions.find(cue => visibleAt(cue, time))?.text ?? '',
    lock: onLock,
    notices: onLock ? lock.notices.filter(({ at }) => at <= time) : [],
    message: visibleAt(message, time) ? message.text : '',
    diary: visibleAt(diary, time) ? diary.text : '',
    struck: time >= diary.strike.end,
    title: time >= title.start,
  };
}
