import original from './intro-v4.json' with {type:'json'};

export default {
  ...original,
  video:'/intro/intro-v4b.mp4',
  frames:original.frames.map(frame=>frame.name==='04-crack-in-phone'?{...frame,at:10.96}:frame),
};
