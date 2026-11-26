import data from './osm-data/walking-grid.json' with {type:'json'};

// The portable build and Node have the grid at startup. Vite loads the
// same payload when the player first asks for a route.
export const walkingData=()=>data;
export const requestWalkingData=()=>Promise.resolve(data);
