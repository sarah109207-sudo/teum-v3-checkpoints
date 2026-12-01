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

const clayWardrobes={
  f1:{hair:'long',coat:'#936e52',garment:'shirt',trousers:'#645748'},
  f2:{hair:'bob',coat:'#b0b1a6',garment:'sweatshirt',trousers:'#8b816f',shape:'round'},
  f3:{hair:'long',coat:'#d7c8ae',garment:'cardigan',trousers:'#706665',shape:'slim'},
  f4:{hair:'parted',coat:'#c68e95',garment:'cardigan',trousers:'#6e675b'},
  f5:{hair:'long',coat:'#545e72',garment:'shirt',trousers:'#666574',shape:'long'},
  f6:{hair:'bob',coat:'#535c74',garment:'shirt',gear:'headphones',trousers:'#747787'},
  m1:{coat:'#d7c6a7',garment:'cardigan',trousers:'#807061'},
  m2:{hair:'parted',coat:'#926c57',trousers:'#69645d',shape:'long'},
  m3:{hair:'parted',coat:'#5f5d64',garment:'cardigan',trousers:'#545960',shape:'slim'},
  m4:{coat:'#9a9fa3',garment:'sweatshirt',gear:'backpack',trousers:'#5f6568'},
  m5:{hair:'parted',coat:'#8b7466',garment:'shirt',trousers:'#777166'},
  m6:{coat:'#454b50',garment:'shirt',trousers:'#62668a',shape:'round'},
};
const clayOutfits={
  cardigan:{coat:'#c3a886',garment:'cardigan'},
  windbreaker:{coat:'#778477',garment:'sweatshirt'},
};
export function clayWardrobe(id,outfit) {
  const preset=Object.hasOwn(clayWardrobes,id)?clayWardrobes[id]:null;
  const clothes=Object.hasOwn(clayOutfits,outfit)?clayOutfits[outfit]:null;
  return {...preset,...clothes};
}
