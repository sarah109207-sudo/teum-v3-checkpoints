import story from './teum-health-ch1.json' with {type:'json'};

export const healthStory=story;
export const healthEpisodeSection='category-welfare';
export const healthOpening=['lock','message','journal','photo','notice','interruption','mascot'];
export const healthPrologueInFuture=phase=>healthOpening.indexOf(phase)>=0&&healthOpening.indexOf(phase)<4;
export const mascotLine=key=>story.mascot[key].replace('{name}',story.mascot.name);

export function withinHealthPhone(panel) {
  for(let current=panel;current;current=current.back) {
    if(current.kind==='health-episode'||current.section===healthEpisodeSection)return true;
  }
  return false;
}
