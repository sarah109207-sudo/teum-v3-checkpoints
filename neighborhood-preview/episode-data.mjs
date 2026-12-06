import data from './teum-episodes.json' with {type:'json'};
import story from './teum-story-v31.json' with {type:'json'};

export const episodeCategories=data.categories;
export const categoryById=Object.fromEntries(episodeCategories.map(row=>[row.id,row]));
export const episodes=data.episodes;
export const resultLabels=data.results;
export const housingEpisode=episodes['first-room'];
export const healthEpisode=episodes.health;
export const episodeChapter=(id,index)=>episodes[id]?.chapters[index];
export const chapterJournal=(id,index)=>story.journalLines[episodeChapter(id,index)?.journal];
export const [factChapter,conditionChapter,wallChapter]=housingEpisode.chapters;
