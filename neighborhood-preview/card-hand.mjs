const hands={
  landlord:{correct:'jeonip',alternatives:['youth-rent','kpass']},
  boss:{correct:'labor_contract',alternatives:['work_experience','min_wage']},
  wage:{correct:'min_wage',alternatives:['labor_contract','work_experience']},
};

export function cardHand(npc,seed,tutorial=false) {
  const {correct,alternatives}=hands[npc];
  const ids=[...(tutorial?alternatives.slice(0,1):alternatives)];
  ids.splice(seed%(ids.length+1),0,correct);
  return {correct,ids};
}
