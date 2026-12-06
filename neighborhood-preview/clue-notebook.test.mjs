import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { clueNotebook, notebookSelected, recordNotebook } from './clue-notebook.mjs';
import { housingOfficeDocs } from './housing-ch1.mjs';
import { investigationPaper } from './paper-investigation.mjs';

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
  const data={diary:['실제 일기'],cards:[{id:'jeonip',title:'실제 카드'}]};
  assert.match(html({...data,tab:'conditions'}),/2장 조건표가 들어올 자리/);
  assert.doesNotMatch(html({...data,tab:'conditions'}),/실제 일기|실제 카드/);
  assert.match(html({...data,tab:'diary'}),/실제 일기/);
  assert.doesNotMatch(html({...data,tab:'diary'}),/실제 카드/);
  const cards=html({...data,tab:'cards'});
  assert.match(cards,/실제 카드/);
  assert.match(cards,/data-action="diary-view-card" data-value="jeonip"/);
});

test('authored records and standalone documents share the four-tab notebook and retain actions',()=>{
  const records=['diary','cards','conditions'].map(tab=>recordNotebook({tab,title:'내 기록',body:'기존 본문',
    actions:'<button data-action="next">다음</button>'},String));
  records.push(investigationPaper({label:'내 기록',title:'등본',hint:'주소',putDown:'put-back',
    rows:[{id:'address',part:'주소',text:'기존 주소',clue:true,action:'collect'}]},String));
  for(const record of records){
    assert.equal(record.match(/data-action="notebook-record-tab"/g).length,4);
    assert.equal(record.match(/aria-pressed="true"/g).length,1);
    assert.match(record,/notebook-spiral/);
    assert.match(record,/notebook-list-scroll/);
  }
  assert.match(records.at(-1),/data-action="put-back"/);
  assert.match(records.at(-1),/data-action="collect" data-value="address"/);
  assert.match(records[0],/data-action="next"/);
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
