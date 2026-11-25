import source from './teum-future-diary.json' with {type:'json'};
import { depthOf, depthPatch } from './depth-state.mjs';

export const diarySource=source;
export const diaryEntries=source.diary;
export const diaryEntry=id=>diaryEntries.find(item=>item.id===id);
export const diaryChapter=state=>state.chapterTwo?2:1;
export const newDiary=()=>({rows:{},charge:3,capacity:3,chapterDays:{1:1},messages:[],fragments:[],lens:{}});
export const diaryOf=state=>({...newDiary(),...depthOf(state).diary});
export const diaryPatch=(state,patch)=>depthPatch(state,{diary:{...diaryOf(state),...patch}});
export const diaryPage=(state,id)=>diaryOf(state).rows[id]??{};
export const visibleDiary=state=>diaryEntries.filter(row=>row.chapter<=diaryChapter(state));
