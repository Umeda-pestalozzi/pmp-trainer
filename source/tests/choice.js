// 意味の問題：初めての語はまず「覚える」画面 → 1分後に4択で確かめる（まず思い浮かべる → 選択肢を見る → 選ぶ → 自信 → 正誤）。
// 「おまかせ」（既定）：覚えている途中の語はその日の最初の1回だけ4択、2回目からは思い出す式。復習は安定度7日未満なら4択、それ以上は思い出す式。
// 思い出す式でも「思い出せない → 4択」に切り替えられる（正解でも「ギリギリ」まで）。自信なしの正解も「ギリギリ」だけ。
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const T0=new Date('2026-12-13T08:00:00+09:00');
(async()=>{const b=await chromium.launch();
const mk=async(dev)=>{const c=await b.newContext({...dev,timezoneId:'Asia/Tokyo',reducedMotion:'reduce'});await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true}));   // ホーム画面のアプリとして開いた状態（Safariの案内の帯なし）
  await p.clock.install({time:T0});return {c,p,errs};};
const open=async p=>{await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');};
const card=async p=>p.evaluate(()=>{const f=document.querySelector('.flash');return f?{kind:f.dataset.kind,note:f.dataset.note,ids:[...f.querySelectorAll('.opt')].map(o=>o.dataset.id),texts:[...f.querySelectorAll('.opt .tx')].map(o=>o.textContent)}:null;});
const names=(p,id)=>p.evaluate(id=>{const t=BY_ID[id];return [t.ja,t.abbr,t.en,...(t.aliases||[])].filter(x=>x&&x.length>=2);},id);
const lastLog=p=>p.evaluate(()=>{const ks=Object.keys(localStorage).filter(k=>k.startsWith('pmpv1:log:')).sort();const l=JSON.parse(localStorage.getItem(ks[ks.length-1])||'[]');return l[l.length-1];});
const cards=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:cards')||'{}'));
const dueMin=async(p,id)=>{const rc=(await cards(p))[id];return (new Date(rc.fsrs.due)-await p.evaluate(()=>Date.now()))/60000;};
const showOpts=async p=>{await p.locator('#bar button:has-text("選択肢を見る")').click();await p.clock.runFor(500);};
const next=async p=>{await p.locator('#bar button:has-text("次へ")').click();await p.clock.runFor(500);};
const settings=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));
const gradesNow=async p=>(await p.locator('.grades button').allInnerTexts()).map(x=>x.split('\n')[0]);
// 復習中のカードを置く（stab: 記憶の安定度・日、ago: 前回から何日）
const seed=(p,list,extra={})=>p.evaluate(([list,extra])=>{const now=Date.now();const cs={};
  for(const [id,stab,ago] of list){const r=makeRec(id,'def');r.firstSeen=new Date(now-30*864e5).toISOString();
    r.fsrs={...r.fsrs,state:2,stability:stab,difficulty:5,reps:4,lapses:0,scheduled_days:ago,elapsed_days:ago,due:new Date(now-3600e3).toISOString(),last_review:new Date(now-ago*864e5).toISOString()};cs[r.id]=r;}
  localStorage.setItem('pmpv1:cards',JSON.stringify(cs));
  const s={...JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'),newOverride:0,...extra};for(const k in s) if(s[k]===undefined) delete s[k];localStorage.setItem('pmpv1:settings',JSON.stringify(s));
  for(const k of Object.keys(localStorage)) if(k.startsWith('pmpv1:log:')) localStorage.removeItem(k);},[list,extra]);

const {c,p,errs}=await mk(devices['iPhone 13']);
await open(p);
ok((await settings(p)).defMode===undefined,'設定がないはずなのに defMode が入っている');

// 1) 初めての語：まず覚える画面（4択にしない）→ 1分後に4択
await p.click('text=学習を始める');
let q=await card(p);const A=q.note;console.log('first card',q.kind,A);
ok(q.kind==='def-study','初めての語が「覚える」画面にならない');
ok(await p.locator('.opt').count()===0&&await p.locator('.sheet').count()===0,'覚える画面に選択肢や赤シートがある');
const defA=await p.evaluate(id=>BY_ID[id].definition,A);ok((await p.locator('.flash').innerText()).includes(defA),'覚える画面に説明が出ない');
let nt=await p.locator('#bar button:has-text("次へ")').innerText();console.log('study button:',nt);
ok(/1分後に4択で確かめます/.test(nt),'覚える画面のボタンの文言が違う');
await next(p);
let lg=await lastLog(p);ok(lg.c===A+':def'&&lg.r===1&&lg.study===true&&!lg.pick,'覚える画面の記録が違う '+JSON.stringify(lg));
let dm=await dueMin(p,A+':def');ok(dm>0&&dm<=1.5,'覚えた語が1分後に出ない');
q=await card(p);const B=q.note;ok(q.kind==='def-study'&&B!==A,'2語目も覚える画面にならない');
await p.clock.runFor(61000);await next(p);
// A の最初の4択（今日の1回目）
q=await card(p);console.log('quiz A',q.kind,q.note,q.ids);
ok(q.note===A&&q.kind==='def-choice','覚えた語の2回目が4択にならない');
ok(await p.locator('.flash .hint').first().innerText().then(x=>x==='まず意味を思い浮かべましょう。'),'先に思い浮かべる案内がない');
ok(await p.locator('#bar .hint').innerText().then(x=>/思い浮かばなければ、そのまま押してOK/.test(x)),'「そのまま押してOK」の案内がない');
ok(await p.locator('.flash .hint').first().evaluate(e=>e.getBoundingClientRect().height<30),'先に思い浮かべる案内が1行でない');
ok(await p.locator('.opts.veiled').count()===1&&!(await p.locator('.opt').first().isVisible()),'選択肢が最初から見えている');
ok(await p.locator('.qhead .chip').count()===1,'4択で分野・新しいの札が出ている');
const topBefore=await p.locator('.opt').first().evaluate(e=>e.getBoundingClientRect().top);
await showOpts(p);
ok(Math.abs(topBefore-await p.locator('.opt').first().evaluate(e=>e.getBoundingClientRect().top))<1,'選択肢を出したときに画面がずれる');
ok(await p.locator('text=この用語の説明はどれですか。').count()===1,'問いかけの文に変わらない');
ok(await p.locator('#bar').isHidden(),'選ぶ前に下のボタンが残っている');
ok(q.ids.length===4&&new Set(q.ids).size===4&&q.ids.filter(id=>id===A).length===1,'選択肢が4つ・正解1つでない');
for(const w of await names(p,A)) ok(q.texts.every(x=>!x.includes(w)),`選択肢に問われている用語名「${w}」が出ている`);
ok(q.texts.every(x=>!x.includes('＿＿')),'伏せ字が「（この用語）」になっていない');
const vis4=await p.evaluate(()=>[...document.querySelectorAll('.opt')].filter(o=>o.getBoundingClientRect().bottom<=innerHeight).length);console.log('iPhone 13: options fully visible',vis4);
// 間違える：正誤は選択肢のすぐ上、「あなた：N番／正解：M番」、赤と緑、選んだ説明は、次へ＝もう一度
const wrong=q.ids.find(id=>id!==A);
await p.locator(`.opt[data-id="${wrong}"]`).click();await p.clock.runFor(500);
ok(await p.locator(`.opt[data-id="${wrong}"].sel`).count()===1,'選んだ選択肢に印が付かない');
await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
ok(await p.locator(`.opt.wrong[data-id="${wrong}"]`).count()===1&&await p.locator('.opt.wrong').count()===1,'選んだ誤答が赤くならない');
ok(await p.locator(`.opt.right[data-id="${A}"]`).count()===1&&await p.locator('.opt.right').count()===1,'正解が緑にならない');
const wl=await p.evaluate(id=>termLabel(BY_ID[id]),wrong);
const vline=await p.locator('.vline').innerText();console.log('verdict:',vline.replace(/\n/g,' / '));
ok(vline.includes(`あなた：${q.ids.indexOf(wrong)+1}番（${wl}の説明）`)&&vline.includes(`正解：${q.ids.indexOf(A)+1}番`),'「あなた：N番／正解：M番」が出ない');
ok(await p.evaluate(()=>{const v=document.querySelector('.vline'),o=document.querySelector('.opts');return !!(v.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING)&&v.getBoundingClientRect().top>=0&&v.getBoundingClientRect().bottom<=innerHeight;}),'正誤が選択肢の上で画面内に出ない');
const other=await p.locator('.vline .pick-diff').innerText();console.log('wrong block:',other.replace(/\n+/g,' / '));   // 選んだ語との違いは判定のすぐ下（.vline の中）
ok(/選んだ説明は/.test(other)&&other.includes(wl)&&!/選んだ用語：/.test(other),'選んだ説明の見比べが想定と違う');
ok(await p.locator('.contrast p.small').count()<=2,'見比べの行が2つを超える');
ok(await p.locator('text=自信があったのに違った問題は、ここで覚え直すと特に残りやすいです。').count()===1,'自信ありの不正解の案内がない');
ok(await p.locator('.grades button').count()===0,'不正解なのに評価ボタンが出ている');
console.log('next button:',await p.locator('#bar button:has-text("次へ")').innerText());
await next(p);
lg=await lastLog(p);console.log('log',JSON.stringify(lg));
ok(lg.k==='def'&&lg.r===1&&lg.ok===false&&lg.pick===wrong&&lg.st===1,'不正解が「もう一度」・選んだ答えつきで記録されない');
dm=await dueMin(p,A+':def');ok(dm>0&&dm<=11,'不正解が10分以内に出し直されない');
// B の最初の4択：押さなくても6秒で選択肢が出る。少し自信で正解 → [ギリギリ, 思い出せた]、キーは評価の番号
q=await card(p);ok(q.note===B&&q.kind==='def-choice','2語目の確かめが4択でない');
await p.clock.runFor(5000);ok(await p.locator('.opts.veiled').count()===1,'6秒たつ前に選択肢が出た');
await p.clock.runFor(1200);ok(await p.locator('.opts.veiled').count()===0&&await p.locator('.opt').first().isVisible(),'6秒たっても選択肢が出ない');
await p.locator(`.opt[data-id="${B}"]`).click();await p.locator('.conf button').nth(1).click();await p.clock.runFor(500);
ok(await p.locator('.vline').innerText().then(x=>x.includes(`正解：${q.ids.indexOf(B)+1}番`)),'正解の番号が出ない');
ok(!/null|undefined/.test(await p.locator('.flash').innerText()),'答えのあとに「null」などが表示されている');
ok((await gradesNow(p)).join()==='ギリギリ,思い出せた','少し自信の正解の評価ボタンが違う');
await p.keyboard.press('1');await p.keyboard.press('4');ok(await p.locator('.grades').count()===1,'出していない評価のキーで進んだ');
await p.keyboard.press('3');lg=await lastLog(p);ok(lg.c===B+':def'&&lg.r===3,'キー3が「思い出せた」にならない');
// A の2回目（今日2回目の問題）：おまかせでは思い出す式
await p.clock.runFor(61000);q=await card(p);
if(q.note!==A){await p.click('text=ここまで');await open(p);await p.click('text=学習を始める');q=await card(p);}
console.log('A again',q.kind,q.note);ok(q.note===A&&q.kind==='def'&&await p.locator('.sheet').count()===1,'同じ日の2回目が思い出す式にならない');

// 2) 復習中のカード：安定度の低い語は4択、高い語は思い出す式。自信ごとの評価
const ids=await p.evaluate(()=>TERMS.slice(0,6).map(t=>t.id));
await seed(p,[...ids.slice(0,5).map(id=>[id,3,8]),[ids[5],20,3]]);
await open(p);await p.click('text=学習を始める');
const plan=['wrong','c1','c2','c3quick','c3slow'];const seen={};
for(let i=0;i<6;i++){
  q=await card(p);if(!q)break;
  if(q.note===ids[5]){
    ok(q.kind==='def',`安定度20日の語が思い出す式にならない（${q.kind}）`);
    ok(await p.locator('.sheet').count()===1&&await p.locator('#to-choice').count()===1,'思い出す式に「思い出せない → 4択で答える」がない');
    await p.clock.runFor(500);await p.locator('#to-choice').click();await p.clock.runFor(500);
    q=await card(p);ok(q.kind==='def-choice'&&q.ids.length===4&&await p.locator('.sheet').count()===0&&await p.locator('.opt').first().isVisible(),'4択に切り替わらない');
    await p.locator(`.opt[data-id="${q.note}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
    ok(await p.locator('.grades button').count()===0,'思い出せずに4択で正解したのに評価ボタンが出る');
    await next(p);lg=await lastLog(p);ok(lg.r===2&&lg.via==='choice'&&lg.pick===q.note,'思い出せずに4択で正解したのが「ギリギリ」で記録されない');
    seen.recall=1;continue;}
  ok(q.kind==='def-choice',`安定度3日の語が4択にならない（${q.kind}）`);
  const step=plan.shift();seen[step]=1;
  await showOpts(p);
  if(step==='wrong'){const w=q.ids.find(id=>id!==q.note);await p.locator(`.opt[data-id="${w}"]`).click();await p.locator('.conf button').nth(0).click();await p.clock.runFor(500);
    await next(p);const rc=(await cards(p))[q.note+':def'];dm=await dueMin(p,q.note+':def');console.log('review again due in min',dm.toFixed(1));
    ok(dm>=5&&dm<=15&&rc.fsrs.lapses===1,'復習カードの不正解が約10分後の出し直しにならない');continue;}
  if(step==='c3slow') await p.clock.runFor(7000);
  await p.locator(`.opt[data-id="${q.note}"]`).click();
  await p.locator('.conf button').nth(step==='c1'?0:step==='c2'?1:2).click();await p.clock.runFor(500);
  ok(await p.locator('.verdict.ok').count()===1,'正解の表示がない');
  const gl=await gradesNow(p);const sug=await p.locator('.grades button.sug').count()?(await p.locator('.grades button.sug').innerText()).split('\n')[0]:null;
  console.log(step,'grades',gl,'suggest',sug);
  if(step==='c1'){ok(gl.length===0&&/ギリギリ/.test(await p.locator('#bar button').innerText()),'自信なしの正解が「ギリギリ」だけにならない');await next(p);}
  else{ok(!gl.includes('もう一度')&&sug==='思い出せた','正解の評価のすすめ方が違う');
    if(step==='c2'||step==='c3slow') ok(gl.join()==='ギリギリ,思い出せた',`${step}: 評価ボタンが違う`);
    if(step==='c3quick') ok(gl.join()==='ギリギリ,思い出せた,かんたん','自信ありで素早い正解に「かんたん」が出ない');
    await p.keyboard.press('3');}   // キー3はいつも「思い出せた」（「かんたん」ではない）
  lg=await lastLog(p);ok(lg.ok&&lg.pick===q.note&&lg.r===(step==='c1'?2:3)&&!lg.via,`${step}: 正解の記録が違う ${JSON.stringify(lg)}`);
}
ok(seen.recall&&seen.wrong&&seen.c1&&seen.c2&&seen.c3quick&&seen.c3slow,'復習カードの場面が全部出なかった '+JSON.stringify(seen));
// 分析：4択の答えを区別して出す・初めての答えは取り違えに数えない
await p.click('text=今日の画面に戻る').catch(()=>{});await open(p);await p.click('#tab-stats');await p.clock.runFor(1000);
const stx=await p.locator('#view').innerText();ok(/意味を選ぶ（4択）/.test(stx)&&/4択の答えです/.test(stx),'分析で4択の答えが区別されていない');

// 3) キーボード：Enter で選択肢、1〜4で選ぶ（押しっぱなしの繰り返しと、画面が変わった直後は無視）
await seed(p,[[ids[0],3,8]]);await open(p);await p.click('text=学習を始める');await p.clock.runFor(500);
q=await card(p);ok(q.kind==='def-choice','キーボード用のカードが4択でない');
await p.keyboard.press('Enter');ok(await p.locator('.opts.veiled').count()===0,'Enter で選択肢が出ない');
await p.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'2',repeat:true,bubbles:true})));
ok(await p.locator('.opt.sel').count()===0,'押しっぱなしの繰り返しで選ばれた');
await p.clock.runFor(500);await p.keyboard.press('3');
ok(await p.locator('.opt').nth(2).evaluate(e=>e.classList.contains('sel')),'キー3で3つ目が選ばれない');
await p.keyboard.press('2');ok(await p.locator('.verdict').count()===0,'ボタンが変わった直後のキーで進んだ');
await p.clock.runFor(500);await p.keyboard.press('3');ok(await p.locator('.verdict').count()===1,'キーで自信を選べない');
await p.clock.runFor(500);await p.keyboard.press(q.ids[2]===q.note?'3':'Enter');
lg=await lastLog(p);ok(lg&&lg.c===q.note+':def'&&lg.pick===q.ids[2]&&lg.cf===3,'キーで答えた記録が違う');

// 4) 設定：おまかせ（既定）／いつも選択式／いつも思い出す式。保存され、開き直しても残る
await p.click('text=今日の画面に戻る').catch(()=>{});await open(p);await p.click('#tab-settings');
ok(await p.locator('#fmt-auto[aria-pressed="true"]').count()===1,'設定でおまかせが選ばれた状態になっていない');
ok(await p.locator('text=本番も4択ですが、思い出す練習のほうが記憶に残ります。').count()===1,'おまかせの説明がない');
await p.click('#fmt-recall');ok((await settings(p)).defMode==='recall','いつも思い出す式が保存されない');
await seed(p,[],{newOverride:undefined});
await open(p);await p.click('#tab-settings');ok(await p.locator('#fmt-recall[aria-pressed="true"]').count()===1,'開き直すと思い出す式の設定が残っていない');
await p.click('#tab-home');await p.click('text=学習を始める');
q=await card(p);console.log('recall card',q.kind);
ok(q.kind==='def'&&await p.locator('.opt').count()===0&&await p.locator('.sheet').count()===1,'いつも思い出す式で、新しい用語が今までの赤シートの流れにならない');
await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await p.clock.runFor(500);
ok(await p.locator('.grades button').count()===4,'思い出す式で評価ボタンが4つ出ない');
await p.keyboard.press('4');lg=await lastLog(p);ok(lg.r===4&&!lg.pick&&!lg.via&&!lg.study,'思い出す式でキー4が「かんたん」にならない');
await p.click('text=ここまで');await p.click('#tab-settings');await p.click('#fmt-choice');ok((await settings(p)).defMode==='choice','いつも選択式が保存されない');
await seed(p,[[ids[5],20,3]]);await open(p);await p.click('text=学習を始める');
q=await card(p);ok(q.kind==='def-choice','いつも選択式なのに安定した語が4択にならない');
await p.click('text=ここまで');await p.click('#tab-settings');await p.click('#fmt-auto');ok((await settings(p)).defMode==='auto','おまかせに戻せない');
const chk=await p.evaluate(()=>['xx','recall','auto','choice',null].map(v=>{const st=v==null?{}:{defMode:v};const r=checkBackup({app:'pmp-trainer',format:1,data:{'pmpv1:cards':'{}','pmpv1:settings':JSON.stringify(st)}});return JSON.parse(r.data['pmpv1:settings']).defMode;}));
console.log('backup defMode',chk);ok(chk[0]===undefined&&chk[1]==='recall'&&chk[2]==='auto'&&chk[3]==='choice'&&chk[4]===undefined,'書き出しファイルの defMode の確かめ方が違う');

// 5) 並びと組み合わせは毎回変わる。用語名の文字だけで正解を当てられる割合（語の一致の手がかり）は35%以下
const sh=await p.evaluate(()=>{const t=BY_ID['pv']||TERMS[0];const orders=new Set(),sets=new Set(),pos=new Set();
  for(let i=0;i<20;i++){const x=defChoices(t).map(o=>o.id);orders.add(x.join());sets.add([...x].sort().join());pos.add(x.indexOf(t.id));}return {orders:orders.size,sets:sets.size,pos:pos.size};});
console.log('shuffle',sh);ok(sh.orders>=5&&sh.pos>=3,'選択肢の並びが毎回変わらない');ok(sh.sets>=2,'ひっかけの選択肢が毎回同じ');
const cue=await p.evaluate(()=>{let hit=0,rev=0,n=0;const t0=performance.now();
  for(let k=0;k<2;k++) for(const t of TERMS){const xs=defChoices(t);const chars=[...new Set(t.ja.replace(/[・ー（）()\s]/g,''))];
    const sc=xs.map(x=>chars.filter(ch=>x.text.includes(ch)).length);const mx=Math.max(...sc);const top=xs.filter((x,i)=>sc[i]===mx);
    n++;if(top.some(x=>x.id===t.id)) hit+=1/top.length;const mn=Math.min(...sc);const low=xs.filter((x,i)=>sc[i]===mn);if(low.some(x=>x.id===t.id)) rev+=1/low.length;}
  return {rate:hit/n,rev:rev/n,ms:(performance.now()-t0)/n};});
console.log('word-match cue rate',(cue.rate*100).toFixed(1)+'%','reverse',(cue.rev*100).toFixed(1)+'%','defChoices ms/card',cue.ms.toFixed(2));
ok(cue.rate<=0.35,`用語名の文字が多い選択肢を選ぶだけで${(cue.rate*100).toFixed(0)}%当たる`);ok(cue.rev<=0.35,`用語名の文字が少ない選択肢を選ぶだけで${(cue.rev*100).toFixed(0)}%当たる`);ok(cue.ms<10,'選択肢を作るのが遅い');
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
await c.close();

// 6) iPhone 幅（320・375・390）で、ランダムな50語の4択がはみ出さない・読める・押しやすい・長さがそろう・何個見えるか
const visStats={};
for(const [W,H] of [[320,568],[375,667],[390,664]]){
  const {c,p,errs}=await mk({...devices['iPhone SE'],viewport:{width:W,height:H},deviceScaleFactor:1});
  await open(p);
  const r=await p.evaluate(()=>{const out={over:[],small:[],short:[],name:[],dup:[],bad:[],len:[],jump:[],firstVis:0,vis:[]};const W=innerWidth,H=innerHeight;
    document.body.classList.add('in-session');sess={startTotal:20,done:0,day:dayKey(),extra:false,mini:false};
    const ids=TERMS.map(t=>t.id).sort(()=>Math.random()-.5).slice(0,50);
    const check=(id,phase)=>{for(const el of document.querySelectorAll('body *')){if(el.closest('[hidden]')||el.closest('.sr'))continue;const r=el.getBoundingClientRect();if(r.width&&r.right>W+0.5){out.over.push(phase+':'+id+':'+(el.className||el.tagName));break;}}
      if(document.documentElement.scrollWidth>W) out.over.push(phase+':'+id+':scrollWidth');};
    for(const id of ids){const t=BY_ID[id];
      renderCard(makeRec(id,'def'),{isNew:true});check(id,'study');   // 覚える画面
      const rec=makeRec(id,'def');rec.fsrs={...rec.fsrs,state:2,stability:3,difficulty:5,reps:3,due:new Date().toISOString(),last_review:new Date(Date.now()-5*864e5).toISOString()};
      renderCard(rec,{});
      const os=[...document.querySelectorAll('.opt')];const xs=os.map(o=>o.dataset.id);
      if(os.length!==4||new Set(xs).size!==4||xs.filter(x=>x===id).length!==1){out.bad.push(id);continue;}
      const txt=os.map(o=>o.querySelector('.tx').textContent);
      if(new Set(txt).size!==4||txt.some((a,i)=>txt.some((b,j)=>i!==j&&sameDef(a,b)))) out.dup.push(id);
      for(const w of [t.ja,t.abbr,t.en,...(t.aliases||[])].filter(x=>x&&x.length>=2)) if(txt.some(x=>x.includes(w))) out.name.push(id+':'+w);
      const inRange=TERMS.filter(o=>o.id!==id&&lenOk(o,t)&&!sameDef(o.definition,t.definition)).length;
      if(inRange>=3&&xs.some(x=>x!==id&&!lenOk(BY_ID[x],t))) out.len.push(id);
      const top0=os[0].getBoundingClientRect().top;check(id,'veiled');
      [...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る').click();
      const r0=os[0].getBoundingClientRect();if(Math.abs(r0.top-top0)>=1) out.jump.push(id);
      for(const o of os){const fs=parseFloat(getComputedStyle(o).fontSize);if(fs<15) out.small.push(id+':'+fs);if(o.getBoundingClientRect().height<44) out.short.push(id);}
      if(r0.bottom<=H) out.firstVis++;out.vis.push(os.filter(o=>o.getBoundingClientRect().bottom<=H).length);
      check(id,'before');
      os.find(o=>o.dataset.id!==id).click();document.querySelector('#bar .conf button').click();check(id,'after');}
    document.body.classList.remove('in-session');return out;});
  const v=r.vis;const all4=v.filter(x=>x===4).length,two=v.filter(x=>x>=2).length;visStats[W]={all4,two,n:v.length};
  console.log(`${W}x${H}`,'overflow',r.over.slice(0,5),'small',r.small.length,'short',r.short.length,'names',r.name.slice(0,5),'dup',r.dup.length,'bad',r.bad.length,'len',r.len.length,'jump',r.jump.length,'| first option visible',r.firstVis,'all 4 visible',all4,'>=2 visible',two,'/',v.length);
  ok(r.over.length===0,`${W}幅ではみ出し: ${r.over.slice(0,5)}`);ok(r.small.length===0,`${W}幅で選択肢の文字が15px未満`);ok(r.short.length===0,`${W}幅で選択肢の高さが44px未満`);
  ok(r.name.length===0,`選択肢に用語名: ${r.name.slice(0,5)}`);ok(r.dup.length===0,`同じような説明が並んだ: ${r.dup.slice(0,5)}`);ok(r.bad.length===0,`選択肢の数・正解の数が違う: ${r.bad.slice(0,5)}`);
  ok(r.len.length===0,`説明の長さが正解と大きく違う選択肢: ${r.len.slice(0,5)}`);ok(r.jump.length===0,`選択肢を出すと画面がずれる: ${r.jump.slice(0,5)}`);
  ok(r.firstVis===v.length,`${W}幅で1つ目の選択肢が最初の画面に全部入らない語がある（${r.firstVis}/${v.length}）`);
  if(W===320) ok(two>=v.length*0.9,`iPhone SE（320）で2つ以上見える語が9割未満（${two}/${v.length}）`);
  if(W===390) ok(all4>=v.length*0.5,`iPhone 13（390）で4つとも見える語が半分未満（${all4}/${v.length}）`);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
  await c.close();}
console.log(fails.length?'CHOICE NG\n- '+fails.join('\n- '):'CHOICE OK');await b.close();process.exit(fails.length?1:0)})();
