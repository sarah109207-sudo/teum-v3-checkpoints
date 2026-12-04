import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { clueNotebook, notebookSelected } from './clue-notebook.mjs';
import { housingOfficeDocs } from './housing-ch1.mjs';

const items=[
  {id:'first',name:'필수 기록',title:'필수 서류',summary:'찾은 문장',use:'허점 찾기'},
  {id:'second',name:'미발견 제목',title:'미발견 원본',required:true},
  {id:'optional',name:'선택 기록',title:'선택 서류',summary:'선택 문장',use:'기록',required:false},
];
const html=(parameters={})=>clueNotebook({scene:'/background.webp',items,found:[],back:'go-back',...parameters},String);

test('notebook conceals missing clues and only counts required ones',()=>{
  const zero=html();
  assert.match(zero,/단서 0\/2/);
  assert.equal(zero.match(/\?\?\?/g).length,3);
  assert.doesNotMatch(zero,/미발견 제목|미발견 원본/);
  const partial=html({found:['first','optional'],focus:'optional'});
  assert.match(partial,/단서 1\/2/);
  assert.match(partial,/data-preview-clue="optional"/);
  assert.doesNotMatch(partial,/미발견 제목|미발견 원본/);
  assert.equal(notebookSelected(items,['first','optional'],'second').id,'first');
});

test('conditions stay empty while diary and cards each display game records on their own tab',()=>{
  const data={diary:['실제 일기'],cards:['실제 카드']};
  assert.match(html({...data,tab:'conditions'}),/2장 조건표가 들어올 자리/);
  assert.doesNotMatch(html({...data,tab:'conditions'}),/실제 일기|실제 카드/);
  assert.match(html({...data,tab:'diary'}),/실제 일기/);
  assert.doesNotMatch(html({...data,tab:'diary'}),/실제 카드/);
  assert.match(html({...data,tab:'cards'}),/실제 카드/);
});

test('the notebook formats the exact story registry sections and inspection date',()=>{
  const registry=housingOfficeDocs(360000,'특약').find(doc=>doc.id==='registry');
  const [property,owner,mortgage,date]=registry.rows;
  assert.match(property[1],/해든빌 203호/);
  assert.match(owner[0],/갑구/);
  assert.doesNotMatch(owner[1],/근저당/);
  assert.match(mortgage[0],/을구/);
  assert.match(mortgage[1],/근저당/);
  assert.equal(mortgage[2],true);
  assert.deepEqual(date,['열람일','2026.02.27']);
});
