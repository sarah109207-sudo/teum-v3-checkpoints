import original from './intro-v4b.mjs';
import v3 from './intro-v3.json' with {type:'json'};

export default {
  ...original,
  video:'/intro/intro-v4c.mp4',
  present:v3.present.map(notice=>notice.app==='지원 안내'?
    {...notice,text:'청년월세 신청 안내 · 3월 30일부터'}:notice),
  captions:original.captions.map((cue,index)=>index===0?{...cue,start:6.625}:cue),
  frames:[
    {at:2.25,name:'00-2026-notice'},
    {at:4.75,name:'01-dismissed-notices'},
    {at:6.04,name:'02-year-reel'},
    {at:6.58,name:'03-2029-stop'},
    {at:7.30,name:'04-morphed-notices'},
    {at:16.8,name:'05-reopened-notice'},
  ],
};
