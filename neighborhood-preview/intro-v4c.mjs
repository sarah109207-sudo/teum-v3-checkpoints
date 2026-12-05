import original from './intro-v4b.mjs';

export default {
  ...original,
  video:'/intro/intro-v4c.mp4',
  captions:original.captions.map((cue,index)=>index===0?{...cue,start:6.625}:cue),
  frames:[
    {at:4.75,name:'01-dismissed-notices'},
    {at:6.04,name:'02-year-reel'},
    {at:6.58,name:'03-2029-stop'},
    {at:7.30,name:'04-morphed-notices'},
  ],
};
