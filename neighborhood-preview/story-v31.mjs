import source from './teum-story-v31.json' with {type:'json'};

export const {acknowledgeFromChapter,journalLines,originalFuture,depositNotice}=source;
export const policyFields=Object.keys(source.policyFields);
export const policyFieldByCard=Object.fromEntries(Object.entries(source.policyFields)
  .flatMap(([field,ids])=>ids.map(id=>[id,field])));
export const withPolicyFields=catalog=>Object.fromEntries(Object.entries(catalog)
  .map(([id,card])=>[id,{...card,field:policyFieldByCard[id]??card.field}]));
export const fieldsCollected=(state,catalog)=>new Set(state.cards.map(id=>catalog[id]?.field).filter(Boolean));
