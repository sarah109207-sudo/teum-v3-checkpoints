const groups={
  f:[['sheet-f1','브라운 베스트'],['minji','후드와 카고'],['sheet-f3','크림 니트'],
    ['sheet-f4','분홍 카디건'],['sheet-f5','네이비 베스트'],['yuri','남색 과잠']],
  m:[['sheet-m1','아이보리 니트'],['classmate','브라운 재킷'],['sheet-m3','차콜 니트'],
    ['taeo','회색 후드'],['sheet-m5','체크 셔츠'],['sheet-m6','검정 재킷']],
};
export const presetGroups=Object.entries(groups).map(([group,items])=>({
  label:group==='f'?'여성 6종':'남성 6종',
  items:items.map(([cast,label],index)=>({id:group+(index+1),cast,label})),
}));
const byId=new Map(presetGroups.flatMap(group=>group.items).map(preset=>[preset.id,preset]));
export const playerPreset=id=>byId.get(id);
