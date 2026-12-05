import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

export const finalReview=new URL('../reviews/settlement-v2/chapter-three/',import.meta.url);
export const feelReview=new URL('../reviews/settlement-v2/finish-feel/',import.meta.url);
const feelFrame=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',feelReview)),scale:'css'});
export function storyControls(page) {
  const sheet=page.locator('#overlays');
  const heading=name=>sheet.getByRole('heading',{name,exact:true}).waitFor();
  const tap=async(name,value)=>{
    await sheet.locator('[data-message-arrival][aria-busy="true"]').first().waitFor({state:'hidden'});
    await sheet.locator(`[data-action="${name}"]${value===undefined?'':`[data-value="${value}"]`}`).first().tap();
  };
  const next=()=>tap('settlement-next');
  const choose=id=>tap('settlement-choose',id);
  const act=verb=>tap('settlement-rebuttal-'+verb);
  const pick=id=>tap('settlement-rebuttal-statement',id);
  const card=id=>tap('settlement-rebuttal-card',id);
  const press=async(id,count)=>{
    await pick(id);await act('press');
    for(let i=0;i<count;i++)await act('press-next');
  };
  const deck=async(id,...cards)=>{
    await pick(id);await act('open-deck');
    for(const item of cards)await card(item);
  };
  const snap=file=>page.screenshot({path:fileURLToPath(new URL(file+'.png',finalReview)),scale:'css',animations:'disabled'});
  return {sheet,heading,tap,next,act,pick,card,press,deck,choose,snap};
}
export const readState=(page,key)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const elapsed=start=>Math.round((performance.now()-start)/100)/10;

export async function playSecondV2(page,{key,withFlyer,capture=false,reload=false}) {
  const {sheet,heading,tap,next,act,press,deck,choose,snap}=storyControls(page);
  await heading('태오의 첫 월급');
  const clock=performance.now(),before=await readState(page,key);
  assert.equal(before.chapterTwo.hasFlyer,withFlyer);
  await next();await next();await next();await choose('go_together');
  await heading('태오');
  await next();await next();
  await sheet.locator('.rebuttal[data-round="store/wage"]').waitFor();
  await press('s2',2);await deck('s1','min_wage','clue_short_contract');await act('submit');
  await sheet.locator('.rebut-result .rebut-big-line').waitFor();
  assert.equal(await sheet.locator('.rebut-source time').textContent(),'2026-11-29');
  assert.match(await sheet.locator('.rebut-source a').first().getAttribute('href'),/law\.go\.kr/);
  await act('next');
  await deck('s1','labor_contract');await act('submit');await act('next');
  await next();await next();await next();await choose('evidence');
  await pickMentor();
  await act('submit');await act('next');await next();await next();
  await choose(withFlyer?'bus':'keep');
  if(!withFlyer){await heading('다친 손목');await next();}
  await heading('첫 월급 퍼즐');await tap('c2-slip','holiday');await next();
  await press('s2',2);await deck('s1','min_wage','clue_attendance');await act('submit');await act('next');
  await heading('급여 명세서 다시 보기');
  assert.equal((await readState(page,key)).chapterTwo.paid,true);
  for(let i=0;i<6;i++)await next();
  await heading('내가 바꾼 미래');
  assert(await sheet.getByText('민지',{exact:true}).isVisible());
  assert.equal(await sheet.locator('.chapter-end-actions button').count(),3);
  const pre=await readState(page,key);
  await tap('third-start');
  await heading('민지');
  const after=await readState(page,key);
  assert.equal(after.chapterTwo.phase,'complete');
  assert.equal(after.depth.diary.fragments.includes(2),true);
  assert.equal(after.chapterThree.scene,'opening/message');
  assert.deepEqual(after.personal,pre.personal);
  assert.deepEqual(after.cards,pre.cards);
  assert.deepEqual(after.depth.settlement,pre.depth.settlement);
  return elapsed(clock);

  async function pickMentor() {
    await deck('s1',withFlyer?'spot_store_flyer':'labor_contract');
    assert.equal(await sheet.locator('.rebut-deck [data-value=spot_store_flyer]').count(),withFlyer?1:0);
    if(reload) {
      await page.reload();await heading('내 카드');
      assert.deepEqual((await readState(page,key)).chapterTwo.rebuttal.hand,['labor_contract']);
    }
  }
}

export async function playThirdV2(page,{key,withFlyer,career='job',capture=false,reload=false,feel=false,reduceMotion=false}) {
  const {sheet,heading,tap,next,act,press,deck,choose,snap}=storyControls(page);
  await heading('민지');
  const clock=performance.now(),before=await readState(page,key);
  assert.equal(before.chapterThree.hasFlyer,withFlyer);
  assert.equal(before.chapterTwo.phase,'complete');
  await next();await next();await choose('wait');
  await heading('서울까지 어떻게 갈까?');
  assert.equal(await sheet.getByText('기차비 환급',{exact:false}).count(),0);
  await tap('c3-ticket','itx');await heading('일반 기차 창가');await tap('c3-ride-skip');
  await heading('서울역');await tap('c3-travel-next');
  await heading('신림역에서 내리기');await tap('c3-ride-skip');
  await heading('민지');
  assert.equal(await sheet.locator('[data-message-arrival]').count(),0,'3D dialogue has no incoming-message effect');
  await next();await next();
  const typing=sheet.locator('[data-message-arrival="3/house/first_note"]');
  if(feel||reduceMotion) {
    await typing.locator('button').waitFor();
    assert.equal(await typing.locator('[data-message-body]').isVisible(),false);
    if(feel)await feelFrame(page,'02-typing');
    else {
      await typing.locator('button').tap();
      assert.equal(await typing.locator('[data-message-body]').isVisible(),true);
      assert.equal((await readState(page,key)).chapterThree.scene,'house/first_note');
    }
  }
  await next();
  await sheet.locator('.rebuttal[data-round="house/deposit_rebuttal"]').waitFor();
  await press('s1',2);
  await deck('s2',withFlyer?'spot_center_flyer':'registry_owner_check','clue_proxy_photo');
  const hand=[withFlyer?'spot_center_flyer':'registry_owner_check','clue_proxy_photo'];
  assert.deepEqual((await readState(page,key)).chapterThree.rebuttal.hand,hand);
  if(reload) {
    await page.reload();await heading('내 카드');
    assert.deepEqual((await readState(page,key)).chapterThree.rebuttal.hand,hand);
  }
  await act('submit');
  if(feel) {
    const delays=await sheet.locator('.rebuttal').evaluate(element=>{
      const timing=Object.fromEntries(element.getAnimations({subtree:true}).map(animation=>{
        const {delay,duration}=animation.effect.getTiming();
        animation.pause();animation.currentTime=350;
        return [animation.animationName,[delay,duration]];
      }));
      return timing;
    });
    assert.deepEqual(delays['rebut-shatter'],[0,540]);
    assert(delays['rebut-flinch'][0]+delays['rebut-flinch'][1]<=600);
    await sheet.locator('.rebut-flash').waitFor();
    await feelFrame(page,'01-rebuttal');
    await sheet.locator('.rebuttal').evaluate(element=>element.getAnimations({subtree:true}).forEach(animation=>animation.play()));
  }
  if(reduceMotion) {
    await page.locator('#rebuttal-success-toast').waitFor();
    assert.match(await page.locator('#rebuttal-success-toast').textContent(),/^미래 안정도 \+\d+%$/);
    assert.equal(await sheet.locator('.rebut-hit-banner').isVisible(),false);
    assert.equal(await sheet.locator('.rebut-flash').isVisible(),false);
    assert.equal(await sheet.locator('.rebut-reaction .dialogue-portrait').evaluate(node=>getComputedStyle(node).animationName),'none');
  }
  await sheet.locator('.rebut-result .rebut-big-line').waitFor();
  assert.equal(await sheet.locator('.rebut-source time').textContent(),'2026-11-29');
  assert((await sheet.locator('.rebut-source a[href*="khug.or.kr"]').count())>0);
  if(capture) {
    await sheet.locator('.rebut-reaction [data-speaker=proxy][data-source]').waitFor();
    await snap('03-proxy');
  }
  await act('next');await deck('s1','move_in_report','fixed_date');
  assert.equal(await sheet.getByText('다시 쓰는 카드',{exact:true}).count(),2);
  await act('submit');await sheet.locator('.rebut-result .rebut-big-line').waitFor();
  assert((await sheet.locator('.rebut-source a[href*="law.go.kr"]').count())>0);
  await act('next');await choose('walk_away');await next();
  await heading('인턴 근로계약서');await next();
  await sheet.locator('.rebuttal[data-round="intern/intern_rebuttal"]').waitFor();
  await press('s1',2);await deck('s2','min_wage','clue_intern_term');
  await act('submit');await sheet.locator('.rebut-result .rebut-big-line').waitFor();
  assert.equal(await sheet.locator('.rebut-source time').textContent(),'2026-11-29');
  assert((await sheet.locator('.rebut-source a[href*="law.go.kr"]').count())>0);
  if(capture) {
    await sheet.locator('.rebut-reaction [data-speaker=hr][data-source]').waitFor();
    await snap('04-hr');
  }
  await act('next');await next();await next();await choose(withFlyer?'help':'later');
  if(withFlyer) {
    await heading('공식 상담 번호를 보냈어요');
    assert((await sheet.locator('a[href*="fsc.go.kr"]').count())>0);
    await next();
  }
  await heading('졸업하고 나서, 지금의 나는 뭘 먼저 해 볼까?');
  if(capture)await snap('05-career');
  await choose(career);
  await heading('마지막 일기가 다시 쓰여요');
  if(capture)await snap('06-final-diary');
  return {seconds:elapsed(clock),...(await playFinal(page,{key,career,capture,share:withFlyer,feel,reduceMotion}))};
}

export async function playFinal(page,{key,career='job',capture=false,share=false,copy=false,alreadySeen=false,feel=false,reduceMotion=false,expectedUrl=new URL('/',page.url()).href}) {
  const {sheet,heading,tap,next,snap}=storyControls(page);
  const clock=performance.now();
  await heading('마지막 일기가 다시 쓰여요');await next();await next();
  await heading('마지막 일기');
  const routes={job:'취업',grad:'대학원',unsure:'아직 모름'};
  assert.equal(await sheet.locator('.settlement-paper small').textContent(),routes[career]);
  const rewritten=sheet.locator('.settlement-final-rewrite');
  assert((await rewritten.locator('.settlement-strike').textContent()).trim());
  if(reduceMotion)assert.equal(await rewritten.locator('.settlement-new').evaluate(node=>getComputedStyle(node).animationName),'none');
  if(feel) {
    await rewritten.evaluate(node=>Promise.all(node.getAnimations({subtree:true}).map(animation=>animation.finished)));
    await feelFrame(page,'03-diary');
  }
  await next();await heading('졸업사진');assert.equal(await sheet.locator('[data-graduate=me]').count(),1);
  assert.equal(await sheet.locator('.graduation-phone').count(),1);
  await page.waitForFunction(()=>document.querySelectorAll('.final-graduation [data-source]').length===5);
  if(capture)await snap('07-graduation');
  await next();await next();await heading('넘겨받은 날');
  const seoul=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',dateStyle:'short'}).format(new Date());
  assert.equal(await sheet.locator('time[datetime]').getAttribute('datetime'),seoul);
  await next();
  const nickname=sheet.locator('.settlement-final h2');
  await nickname.waitFor();
  const title=await nickname.textContent();
  assert(title.trim());
  assert((await sheet.locator('.settlement-final-sub').textContent()).trim());
  const grade=await sheet.locator('[data-final-grade]').getAttribute('data-final-grade');
  assert.match(grade,/^[SAB]$/);assert.equal(await sheet.locator('.settlement-score-grid>div').count(),4);
  assert(await sheet.locator('.settlement-final').evaluate(node=>{
    const panel=node.closest('.panel'),button=node.querySelector('button');
    const parent=panel.getBoundingClientRect(),action=button.getBoundingClientRect();
    if(panel.scrollWidth>panel.clientWidth||action.top<parent.top||action.bottom>parent.bottom)return false;
    return Array.from(node.querySelectorAll('h2,.settlement-final-sub,[data-final-grade],.settlement-score-grid div'))
      .every(field=>field.scrollWidth<=field.clientWidth);
  }));
  if(feel)await feelFrame(page,'04-ending-title');
  await next();await heading('이 폰을 친구에게 넘기기');
  const text=`3년 뒤 내 폰이 도착했어. 내 별명은 '${title}'(${grade} · ${routes[career]}). 이제 네 차례야.`;
  assert.equal(await sheet.locator('.settlement-paper p').textContent(),text);
  if(capture)await snap('08-handoff');
  if(feel)await feelFrame(page,'05-share-copy');
  if(share||copy) {
    await tap(share?'third-share':'third-copy');
    const payload=await page.evaluate(()=>window.sharedPhone);
    if(copy)assert.equal(payload,`${text}\n${expectedUrl}`);
    else assert.deepEqual(payload,{title:'틈',text,url:expectedUrl});
  } else await tap('third-close-share');
  if(alreadySeen) {
    await heading('다음 사람에게');
    assert.equal(await sheet.getByRole('button',{name:'볼래',exact:true}).count(),0);
  } else await sheet.getByRole('button',{name:'볼래',exact:true}).tap();
  const benefits=sheet.locator('.panel.real-open-results');
  if(!alreadySeen) {
    await benefits.waitFor();
    assert((await benefits.locator('a[target=_blank]').count())>0);
    assert((await benefits.locator('time[datetime]').count())>0);
    if(capture)await snap('09-open-now');
  }
  const after=await readState(page,key);
  assert.equal(after.chapterThree.scene,'ending/open_now');
  assert.equal(after.chapterThree.benefitsOffered,true);
  assert.deepEqual(after.depth.diary.fragments,[1,2,3]);
  return {finalSeconds:elapsed(clock),grade};
}
