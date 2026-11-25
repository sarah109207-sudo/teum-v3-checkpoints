import { endingTitles, nameEnding, predict } from '../simulation/forecast.mjs';

export const endingHeading='3년 뒤의 나';
const labels=['일상을 꾸려 가는 나','살림을 지킨 나','곁을 지킨 나','내 길을 찾은 나','다시 시작하는 나'];
export const endingName=outcome=>labels[endingTitles.indexOf(outcome)]??labels[0];
export const storyEnding=(state,forecast)=>endingName(nameEnding(forecast??predict(state.brain)));
