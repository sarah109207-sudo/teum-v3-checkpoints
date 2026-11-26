import assert from 'node:assert/strict';
import test from 'node:test';
import first from './chapter-source.json' with {type:'json'};
import national from './chapter-scholarship.json' with {type:'json'};
import rent from './teum-card-rent.json' with {type:'json'};
import pm from './teum-card-pm.json' with {type:'json'};
import transport from './teum-transport.json' with {type:'json'};
import kus from './teum-cards-kus.json' with {type:'json'};
import hongik from './teum-cards-hongik.json' with {type:'json'};
import second from './teum-cards-ch2-safety.json' with {type:'json'};
import oldSimulation from '../content/reality-cards.json' with {type:'json'};
import { cardsFor,cardVerdict,lockedSeoulCards,startChapter } from './chapter.mjs';
import { advanceChapterTwo,chapterTwo,minimumWageAt,startChapterTwo,wageForGame } from './chapter-two.mjs';
import { depthPatch } from './depth-state.mjs';
import { policyDate,seoulTimestamp } from './policy-clock.mjs';
import { cardFreshness } from './school-cards.mjs';
import { futureStory,scholarshipOpen } from './story-state.mjs';

const clock=(state,time)=>policyDate(state,new Date(seoulTimestamp(`2024-01-01T${time}`)));
const atDay=(date,day=1)=>depthPatch(startChapter({seed:42,date}),{day});

test('teaching and scholarship application periods close on the Seoul clock and game day',()=>{
  const teaching=atDay('2026-12-03',2);
  assert.equal(cardFreshness('kus_teaching',kus.cards.kus_teaching,clock(teaching,'15:59')).active,true);
  const late=clock(teaching,'16:01');
  assert.equal(cardVerdict(teaching,'kus_teaching',late).outcome,'올해 끝남');
  assert.equal(cardFreshness('kus_teaching',kus.cards.kus_teaching,late).status,'closed');

  const grant=atDay('2027-01-06',2);
  assert(scholarshipOpen(clock(grant,'17:59')));
  assert(!scholarshipOpen(clock(grant,'18:01')));
  assert(cardFreshness('national_scholarship',national,clock(grant,'18:01')).ended);
});

test('2027 minimum wage changes the required pay, shortage and credited amount',()=>{
  const act=(state,commands)=>commands.reduce((next,[id,value])=>advanceChapterTwo(next,id,value),state);
  function puzzle(date) {
    const fresh=atDay(date),state={...fresh,story:{...fresh.story,chapter2:true}};
    return act(startChapterTwo(state,futureStory(state).meters),[
      ...chapterTwo.opening.beats.map(()=>['opening']),['job','accept'],['rumor'],['contract','ask'],['contract','tell'],
      ['slip','hourly'],['slip','holiday'],
    ]);
  }
  const before=puzzle('2026-12-31'),after=puzzle('2027-01-01');
  assert.equal(minimumWageAt(clock(before,'23:59:59')),10320);
  assert.equal(minimumWageAt(clock(after,'00:00:00')),10700);
  const old=wageForGame(before),current=wageForGame(after);
  assert.deepEqual([old.minimum,old.holiday,old.shortage],[10320,132096,184576]);
  assert.deepEqual([current.minimum,current.holiday,current.shortage],[10700,136960,213760]);
  const paid=act(after,[['review-slip']]);
  assert.equal(paid.brain.money.balance-after.brain.money.balance,213760);
  assert.equal(paid.chapterTwo.paid,213760);
  assert.equal(wageForGame(act(before,[['review-slip']]),clock(after,'00:01')).minimum,10320);
});

test('Ieung Pass ends at midnight in Seoul and source freshness expires after six months',()=>{
  const before=atDay('2026-12-31'),after=atDay('2027-01-01');
  assert(!cardVerdict(before,'ieung_pass',clock(before,'23:59:59')).ended);
  assert(cardVerdict(after,'ieung_pass',clock(after,'00:00:00')).ended);
  const item=second.chapter2_cards.labor_contract;
  assert(!cardFreshness('labor_contract',item,clock(atDay('2027-05-25'),'23:59')).stale);
  assert(cardFreshness('labor_contract',item,clock(atDay('2027-05-26'),'00:00')).stale);
});

const sets={first:first.CARDS,national:{national},rent:{rent:rent.rent},kickboard:{pm:pm.pm,pm_law_vote:pm.pm_law_vote},
  transit:transport.cards,kus:kus.cards,hongik:hongik.cards,second:second.chapter2_cards,secondNow:second.now_cards,
  safety:second.safety_cards,seoul:lockedSeoulCards,initialSimulation:Object.fromEntries(oldSimulation.cards.map(card=>[card.id,{
    lb:card.type,t:card.title,p:card.summary,status:card.status,asof:oldSimulation.checkedOn,src:card.sources.map(source=>[source.label,source.url]),
  }]))};
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const records=Object.entries(sets).flatMap(([set,group])=>Object.entries(group).filter(([id])=>!id.startsWith('_')).map(([id,card])=>[set,id,card]));
const count=records.length;
test(`all ${count} card records have content, status, as-of and provenance`,()=>{
  for(const [set,id,card] of records) {
    for(const field of ['lb','t','p','status','asof'])assert(nonempty(card[field]),`${set}/${id}.${field}`);
    assert(/^\d{4}-\d\d-\d\d$/.test(card.asof),`${set}/${id}.asof format`);
    assert(Array.isArray(card.src)&&card.src.length>0&&card.src.every(source=>nonempty(source[0])),`${set}/${id}.src`);
    if(card.status==='now') {
      const {start,end}=card.period??{};
      assert(start||end,`${set}/${id}.period`);
      for(const date of [start,end].filter(Boolean))assert(Number.isFinite(seoulTimestamp(date)),`${set}/${id}.period timestamp`);
      if(start&&end)assert(seoulTimestamp(start)<seoulTimestamp(end));
    }
  }
});

test('all nine Seoul files are catalog previews even after chapter two unlocks chapter three',()=>{
  assert.equal(Object.keys(lockedSeoulCards).length,9);
  const first=atDay('2027-01-01');
  for(const state of [first,{...first,chapterTwo:{phase:'complete',chapter3:true}}]) {
    for(const id of Object.keys(lockedSeoulCards))assert(!Object.hasOwn(cardsFor(state),id));
  }
});
