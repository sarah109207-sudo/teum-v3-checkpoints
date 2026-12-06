import { test } from 'node:test';
import assert from 'node:assert/strict';
import { investigationPaper,inspectPaperLine } from './paper-investigation.mjs';

function lineFixture({clue=false,storyAction=false}={}) {
  const note={textContent:''};
  const attributes=new Map(clue?[['data-paper-clue','']]:[]);
  if(storyAction)attributes.set('data-action','settlement-registry');
  const paper={dataset:{paperHint:'을구를 살펴봐요.'},querySelector:()=>note};
  const classes=new Set();
  const line={closest:()=>paper,classList:classes,hasAttribute:key=>attributes.has(key),
    setAttribute:(key,value)=>attributes.set(key,value)};
  return { target:{closest:()=>line},note,attributes,classes };
}

test('ordinary document lines only give feedback, then a direction hint',()=>{
  const {target,note,classes}=lineFixture({storyAction:true});
  assert.equal(inspectPaperLine(target),true);
  assert.equal(note.textContent,'평범한 문장이야');
  assert.equal(inspectPaperLine(target),true);
  assert.equal(note.textContent,'을구를 살펴봐요.');
  assert.equal(classes.size,0);
});

test('registry clue keeps the existing story action and marked papers do not offer it again',()=>{
  const {target,note,classes}=lineFixture({clue:true,storyAction:true});
  assert.equal(inspectPaperLine(target),false);
  assert.equal(note.textContent,'');
  assert.equal(classes.size,0);
  const options={label:'서류',title:'등기부',hint:'을구',
    rows:[{id:'loan',text:'근저당권',clue:true,action:'settlement-registry'}]};
  assert.match(investigationPaper(options,String),/data-action="settlement-registry" data-value="loan"/);
  const marked=investigationPaper({...options,marked:true},String);
  assert.doesNotMatch(marked,/data-action="settlement-registry"/);
  assert.match(marked,/aria-pressed="true" class="settlement-mark"/);
});

test('a flyer or clause observation only highlights the line and may be repeated safely',()=>{
  const {target,note,attributes,classes}=lineFixture({clue:true});
  for(let attempt=0;attempt<2;attempt++)assert.equal(inspectPaperLine(target),true);
  assert.equal(note.textContent,'단서 획득!');
  assert.equal(attributes.get('aria-pressed'),'true');
  assert.deepEqual([...classes],['settlement-mark']);
  assert.equal(attributes.has('data-action'),false);
});
