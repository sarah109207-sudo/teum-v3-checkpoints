export const clayLooks=Object.freeze([
  {id:'moss',label:'초록 재킷',hair:'sweep',ink:'#4e3b32',coat:'#688479',shirt:'#e8d6b6',pants:'#424c53',detail:'jacket'},
  {id:'oat',label:'오트 니트',hair:'bob',ink:'#684837',coat:'#c8a984',shirt:'#eee0bf',pants:'#657287',detail:'cardigan'},
  {id:'ink',label:'남색 후드',hair:'crop',ink:'#3d3838',coat:'#536781',shirt:'#b8c4c6',pants:'#80715f',detail:'hood'},
]);

const oldLook={
  f1:'oat',f2:'oat',f3:'oat',f4:'oat',f5:'ink',f6:'ink',
  m1:'oat',m2:'oat',m3:'ink',m4:'ink',m5:'moss',m6:'ink',
};

export function clayLook(preset) {
  const id=Object.hasOwn(oldLook,preset)?oldLook[preset]:preset;
  return clayLooks.find(look=>look.id===id)??clayLooks[0];
}

export const storyPlayerLook=Object.freeze({
  id:'teal-hoodie',hair:'bob',ink:'#62412d',coat:'#2F5D62',shirt:'#f2dec0',pants:'#513729',
  detail:'hood',extra:'story-player',headScale:1.07,height:2.02,
});

// In-game colors track the default portrait slot. The source portraits remain
// usable at dialogue scale, while the shared sculpt keeps faces clear at street scale.
export const castLooks=Object.freeze({
  yuri:{hair:'bob',ink:'#644232',coat:'#5b4977',shirt:'#eee4cd',pants:'#868092',detail:'varsity',extra:'headphones'},
  taeo:{hair:'sweep',ink:'#65442f',coat:'#719f94',shirt:'#c4c5bc',pants:'#7b818c',detail:'hood',extra:'backpack'},
  minji:{hair:'bun',ink:'#473028',coat:'#dec3b4',shirt:'#dfd4bf',pants:'#80775c',detail:'hood',extra:'backpack'},
  landlord:{hair:'bob',ink:'#684632',coat:'#d6bba3',shirt:'#eee0c7',pants:'#665049',detail:'cardigan',extra:'earrings'},
  broker:{hair:'part',ink:'#44352e',coat:'#494151',shirt:'#e2d9ce',pants:'#43434b',detail:'tie',extra:'briefcase'},
  mentor:{hair:'sweep',ink:'#4d3830',coat:'#344845',shirt:'#e8dbc0',pants:'#5c5248',detail:'varsity',extra:'hipbag'},
  clerk:{hair:'part',ink:'#43362b',coat:'#758b8d',shirt:'#e5decb',pants:'#4f565e',detail:'badge',extra:'glasses'},
  prof:{hair:'part',ink:'#756455',coat:'#69513e',shirt:'#dfd4bc',pants:'#a48f77',detail:'cardigan',extra:'glasses'},
  boss:{hair:'crop',ink:'#797774',coat:'#a2b7c0',shirt:'#e6dbcb',pants:'#575858',detail:'apron',accent:'#405c4b'},
  career:{hair:'long',ink:'#45342e',coat:'#50596e',shirt:'#ded4c0',pants:'#625d68',detail:'badge'},
  proxy:{hair:'part',ink:'#493a33',coat:'#8d7564',shirt:'#d7c5ad',pants:'#6a625b',detail:'check',extra:'glasses'},
  hr:{hair:'long',ink:'#423534',coat:'#525a70',shirt:'#e2d7c7',pants:'#545362',detail:'badge'},
  neighbor:{hair:'crop',ink:'#604530',coat:'#9c9ea9',shirt:'#e0c5a3',pants:'#63666e',detail:'jacket',extra:'bag'},
  grandma:{hair:'bun',ink:'#a39d95',coat:'#bb9495',shirt:'#e9d9b2',pants:'#6c534e',detail:'cardigan',extra:'bag',scale:.94},
  elder:{hair:'crop',ink:'#a59a87',coat:'#947159',shirt:'#d9c7ac',pants:'#a59278',detail:'cardigan',extra:'cap',scale:.94},
  youngWoman:{hair:'long',ink:'#694832',coat:'#dfc1a7',shirt:'#ead7b3',pants:'#768b9a',detail:'jacket',extra:'bag'},
  youngMan:{hair:'part',ink:'#533e31',coat:'#a1a6b1',shirt:'#e5d8bd',pants:'#5e6371',detail:'jacket',extra:'backpack'},
  girl:{hair:'bun',ink:'#6f4d35',coat:'#cb9187',shirt:'#ebd7c1',pants:'#8a7b75',detail:'varsity',scale:.72},
  boy:{hair:'sweep',ink:'#654536',coat:'#d6bd98',shirt:'#eee0c4',pants:'#6c6259',detail:'hood',extra:'yellowCap',scale:.72},
  classmate:{hair:'part',ink:'#654939',coat:'#92705d',shirt:'#e2cdb0',pants:'#71695c',detail:'jacket'},
  patrol:{hair:'crop',ink:'#4c4241',coat:'#607e99',shirt:'#d8e2df',pants:'#39495c',detail:'badge',extra:'cap'},
  mom:{hair:'curl',ink:'#654331',coat:'#c6a68f',shirt:'#e5d0ae',pants:'#725e55',detail:'cardigan',extra:'earrings'},
});
