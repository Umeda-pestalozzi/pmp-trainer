// 意味の問題の4択：まず思い浮かべる → 選択肢を見る → 選ぶ → 自信 → 正誤。間違えたら「もう一度」、正解なら自信に合わせた評価。
// 設定「おまかせ」（既定）は覚えたての語だけ4択、定着した語は思い出す式。思い出す式でも「思い出せない → 4択」に切り替えられる（正解でも「ギリギリ」まで）
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const T0=new Date('2026-12-13T08:00:00+09:00');
(async()=>{const b=await chromium.launch();
const mk=async(dev)=>{const c=await b.newContext({...dev,timezoneId:'Asia/Tokyo'});await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.clock.install({time:T0});return {c,p,errs};};
const open=async p=>{await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');};
const card=async p=>p.evaluate(()=>{const f=document.querySelector('.flash');return f?{kind:f.dataset.kind,note:f.dataset.note,ids:[...f.querySelectorAll('.opt')].map(o=>o.dataset.id),texts:[...f.querySelectorAll('.opt .tx')].map(o=>o.textContent)}:null;});
const names=(p,id)=>p.evaluate(id=>{const t=BY_ID[id];return [t.ja,t.abbr,t.en,...(t.aliases||[])].filter(x=>x&&x.length>=2);},id);
const lastLog=p=>p.evaluate(()=>{const ks=Object.keys(localStorage).filter(k=>k.startsWith('pmpv1:log:')).sort();const l=JSON.parse(localStorage.getItem(ks[ks.length-1])||'[]');return l[l.length-1];});
const cards=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:cards')||'{}'));
const showOpts=async p=>{await p.locator('#bar button:has-text("選択肢を見る")').click();await p.clock.runFor(500);};
const settings=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));
// 復習中のカードを置く（stab: 記憶の安定度・日）
const seed=(p,list,extra={})=>p.evaluate(([list,extra])=>{const now=Date.now();const cs={};
  for(const [id,stab,ago] of list){const r=makeRec(id,'def');r.firstSeen=new Date(now-30*864e5).toISOString();
    r.fsrs={...r.fsrs,state:2,stability:stab,difficulty:5,reps:4,lapses:0,scheduled_days:ago,elapsed_days:ago,due:new Date(now-3600e3).toISOString(),last_review:new Date(now-ago*864e5).toISOString()};cs[r.id]=r;}
  localStorage.setItem('pmpv1:cards',JSON.stringify(cs));
  const s={...JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'),newOverride:0,...extra};localStorage.setItem('pmpv1:settings',JSON.stringify(s));
  for(const k of Object.keys(localStorage)) if(k.startsWith('pmpv1:log:')) localStorage.removeItem(k);},[list,extra]);

const {c,p,errs}=await mk(devices['iPhone 13']);
await open(p);
ok((await settings(p)).defMode===undefined,'設定がないはずなのに defMode が入っている');
// 1) 新しい用語：おまかせ（既定）では4択。まず思い浮かべる → 「選択肢を見る」
await p.click('text=学習を始める');
let q=await card(p);console.log('first card',q&&q.kind,q&&q.note,q&&q.ids);
ok(q&&q.kind==='def-choice','おまかせで新しい用語が4択になっていない');
ok(await p.locator('text=まず頭の中で意味を思い浮かべてから、選んでください。').count()===1,'先に思い浮かべる案内がない');
ok(await p.locator('.opts.veiled').count()===1&&!(await p.locator('.opt').first().isVisible()),'選択肢が最初から見えている');
const topBefore=await p.locator('.opt').first().evaluate(e=>e.getBoundingClientRect().top);
await showOpts(p);
const topAfter=await p.locator('.opt').first().evaluate(e=>e.getBoundingClientRect().top);
ok(await p.locator('.opt').first().isVisible()&&Math.abs(topBefore-topAfter)<1,'選択肢を出したときに画面がずれる／出ない');
ok(await p.locator('text=この用語の説明はどれですか。').count()===1,'問いかけの文に変わらない');
ok(await p.locator('#bar').isHidden(),'選ぶ前に下のボタンが残っている');
ok(q.ids.length===4&&new Set(q.ids).size===4,'選択肢が4つの別々の説明でない');
ok(q.ids.filter(id=>id===q.note).length===1,'正解の選択肢がちょうど1つでない');
for(const w of await names(p,q.note)) ok(q.texts.every(x=>!x.includes(w)),`選択肢に問われている用語名「${w}」が出ている`);
// 間違える：赤と緑、「選んだ説明は」、似ている用語は2つまで、次へ＝もう一度
const wrong=q.ids.find(id=>id!==q.note);
await p.locator(`.opt[data-id="${wrong}"]`).click();await p.clock.runFor(500);
ok(await p.locator(`.opt[data-id="${wrong}"].sel`).count()===1,'選んだ選択肢に印が付かない');
await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
ok(await p.locator('.opt.wrong').count()===1&&await p.locator(`.opt.wrong[data-id="${wrong}"]`).count()===1,'選んだ誤答が赤くならない');
ok(await p.locator('.opt.right').count()===1&&await p.locator(`.opt.right[data-id="${q.note}"]`).count()===1,'正解が緑にならない');
const wl=await p.evaluate(id=>termLabel(BY_ID[id]),wrong);
const other=await p.locator('.contrast').innerText();console.log('wrong block:',other.replace(/\n+/g,' / '));
ok(/選んだ説明は/.test(other)&&other.includes(wl),'選んだ説明がどの用語のものか出ない');
ok(await p.locator('.contrast p.small').count()<=2,'見比べの行が2つを超える');
ok(await p.locator('.verdict.ng').count()===1,'不正解の表示がない');
ok(await p.locator('.grades button').count()===0,'不正解なのに評価ボタンが出ている');
console.log('next button:',await p.locator('#bar button:has-text("次へ")').innerText());
await p.locator('#bar button:has-text("次へ")').click();
let lg=await lastLog(p);console.log('log',JSON.stringify(lg));
ok(lg&&lg.k==='def'&&lg.r===1&&lg.ok===false&&lg.pick===wrong,'不正解が「もう一度」・選んだ答えつきで記録されない');
let rc=(await cards(p))[q.note+':def'];let dm=(new Date(rc.fsrs.due)-await p.evaluate(()=>Date.now()))/60000;console.log('new card again due in min',dm.toFixed(1));
ok(dm>0&&dm<=11,'新しい用語の不正解が10分以内に出し直されない');ok(rc.kind==='def','カードの種類が def でない');
// 押さなくても3秒で選択肢が出る
q=await card(p);ok(q.kind==='def-choice','2枚目が4択でない');
await p.clock.runFor(2500);ok(await p.locator('.opts.veiled').count()===1,'3秒たつ前に選択肢が出た');
await p.clock.runFor(800);ok(await p.locator('.opts.veiled').count()===0&&await p.locator('.opt').first().isVisible(),'3秒たっても選択肢が出ない');

// 2) 復習中のカード：おまかせでは安定度の低い語は4択、高い語は思い出す式。自信ごとの評価のすすめ方
const ids=await p.evaluate(()=>TERMS.slice(0,6).map(t=>t.id));
// 安定度3日・8日前（忘れかけ）×5枚と、安定度20日・3日前（よく覚えている）×1枚
await seed(p,[...ids.slice(0,5).map(id=>[id,3,8]),[ids[5],20,3]]);
await open(p);await p.click('text=学習を始める');
const plan=['wrong','c1','c2','c3quick','c3slow'];const seen={};
for(let i=0;i<6;i++){
  q=await card(p);if(!q)break;
  if(q.note===ids[5]){
    ok(q.kind==='def',`おまかせで安定度20日の語が思い出す式にならない（${q.kind}）`);
    ok(await p.locator('.sheet').count()===1&&await p.locator('#to-choice').count()===1,'思い出す式に「思い出せない → 4択で答える」がない');
    await p.clock.runFor(500);await p.locator('#to-choice').click();await p.clock.runFor(500);
    q=await card(p);ok(q.kind==='def-choice'&&q.ids.length===4&&await p.locator('.sheet').count()===0,'4択に切り替わらない');
    ok(await p.locator('.opt').first().isVisible(),'切り替えた4択で選択肢がすぐ出ない');
    await p.locator(`.opt[data-id="${q.note}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
    ok(await p.locator('.grades button').count()===0&&await p.locator('#bar button:has-text("次へ")').count()===1,'思い出せずに4択で正解したのに評価ボタンが出る');
    await p.locator('#bar button:has-text("次へ")').click();
    lg=await lastLog(p);console.log('via choice log',JSON.stringify(lg));ok(lg.r===2&&lg.via==='choice'&&lg.pick===q.note,'思い出せずに4択で正解したのが「ギリギリ」で記録されない');
    seen.recall=1;continue;}
  ok(q.kind==='def-choice',`おまかせで安定度3日の語が4択にならない（${q.kind}）`);
  const step=plan.shift();seen[step]=1;
  await showOpts(p);
  if(step==='wrong'){const w=q.ids.find(id=>id!==q.note);await p.locator(`.opt[data-id="${w}"]`).click();await p.locator('.conf button').nth(0).click();await p.clock.runFor(500);
    await p.locator('#bar button:has-text("次へ")').click();
    rc=(await cards(p))[q.note+':def'];dm=(new Date(rc.fsrs.due)-await p.evaluate(()=>Date.now()))/60000;console.log('review again due in min',dm.toFixed(1),'lapses',rc.fsrs.lapses);
    ok(dm>=5&&dm<=15&&rc.fsrs.lapses===1,'復習カードの不正解が約10分後の出し直しにならない');
    lg=await lastLog(p);ok(lg.r===1&&lg.pick===w&&lg.cf===1,'復習カードの不正解の記録が違う');continue;}
  if(step==='c3slow') await p.clock.runFor(7000);
  await p.locator(`.opt[data-id="${q.note}"]`).click();
  await p.locator('.conf button').nth(step==='c1'?0:step==='c2'?1:2).click();await p.clock.runFor(500);
  ok(await p.locator('.verdict.ok').count()===1,'正解の表示がない');
  ok(!/null|undefined/.test(await p.locator('.flash').innerText()),'答えのあとに「null」などが表示されている');
  ok(await p.locator('.contrast p.small').count()<=2,'見比べの行が2つを超える');
  const gl=(await p.locator('.grades button').allInnerTexts()).map(x=>x.split('\n')[0]);const sug=(await p.locator('.grades button.sug').innerText()).split('\n')[0];
  console.log(step,'grades',gl,'suggest',sug);
  ok(!gl.includes('もう一度'),`${step}: 正解なのに「もう一度」がある`);ok(sug!=='かんたん',`${step}: 「かんたん」がすすめられた`);
  if(step==='c1') ok(sug==='ギリギリ'&&gl.join()==='ギリギリ,思い出せた','自信なしの正解で「ギリギリ」がすすめられない');
  if(step==='c2') ok(sug==='思い出せた'&&gl.join()==='ギリギリ,思い出せた','少し自信の正解で「思い出せた」がすすめられない');
  if(step==='c3quick') ok(sug==='思い出せた'&&gl.join()==='ギリギリ,思い出せた,かんたん','自信ありで素早い正解に「かんたん」が出ない');
  if(step==='c3slow') ok(sug==='思い出せた'&&gl.join()==='ギリギリ,思い出せた','自信ありでも時間がかかった正解に「かんたん」が出ている');
  await p.locator('.grades button.sug').click();
  lg=await lastLog(p);ok(lg.ok&&lg.pick===q.note&&lg.r===(step==='c1'?2:3)&&!lg.via,`${step}: 正解の記録が違う ${JSON.stringify(lg)}`);
}
ok(seen.recall&&seen.wrong&&seen.c1&&seen.c2&&seen.c3quick&&seen.c3slow,'復習カードの場面が全部出なかった '+JSON.stringify(seen));

// 3) キーボード：Enter で選択肢、1〜4で選ぶ（押しっぱなしの繰り返しと、画面が変わった直後は無視）
await seed(p,[],{newOverride:null});await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('pmpv1:settings'));delete s.newOverride;localStorage.setItem('pmpv1:settings',JSON.stringify(s));});
await open(p);await p.click('text=学習を始める');await p.clock.runFor(500);
q=await card(p);ok(q.kind==='def-choice','キーボード用の新しい用語が4択でない');
await p.keyboard.press('Enter');ok(await p.locator('.opts.veiled').count()===0,'Enter で選択肢が出ない');
await p.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'2',repeat:true,bubbles:true})));
ok(await p.locator('.opt.sel').count()===0,'押しっぱなしの繰り返しで選ばれた');
await p.clock.runFor(500);await p.keyboard.press('3');
ok(await p.locator('.opt').nth(2).evaluate(e=>e.classList.contains('sel')),'キー3で3つ目が選ばれない');
await p.keyboard.press('2');ok(await p.locator('.verdict').count()===0,'ボタンが変わった直後のキーで進んだ');
await p.clock.runFor(500);await p.keyboard.press('3');ok(await p.locator('.verdict').count()===1,'キーで自信を選べない');
await p.clock.runFor(500);await p.keyboard.press(q.ids[2]===q.note?'2':'Enter');
lg=await lastLog(p);ok(lg&&lg.c===q.note+':def'&&lg.pick===q.ids[2]&&lg.cf===3,'キーで答えた記録が違う');

// 4) 設定：おまかせ（既定）／いつも選択式／いつも思い出す式。保存され、開き直しても残る
await p.click('text=ここまで');await p.click('#tab-settings');
ok(await p.locator('#fmt-auto[aria-pressed="true"]').count()===1,'設定でおまかせが選ばれた状態になっていない');
ok(await p.locator('text=覚えたての語は4択で、定着してきた語は思い出す形で出します。思い出す方が記憶に残りやすいためです。').count()===1,'おまかせの説明がない');
await p.click('#fmt-recall');ok((await settings(p)).defMode==='recall','いつも思い出す式が保存されない');
await open(p);await p.click('#tab-settings');ok(await p.locator('#fmt-recall[aria-pressed="true"]').count()===1,'開き直すと思い出す式の設定が残っていない');
await p.click('#tab-home');await p.click('text=学習を始める');
q=await card(p);console.log('recall card',q.kind);
ok(q.kind==='def'&&await p.locator('.opt').count()===0&&await p.locator('.sheet').count()===1,'いつも思い出す式で、新しい用語が赤シートの流れにならない');
await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await p.clock.runFor(500);
ok(await p.locator('.grades button').count()===4,'思い出す式で評価ボタンが4つ出ない');
await p.locator('.grades button').nth(2).click();lg=await lastLog(p);ok(lg.r===3&&!lg.pick&&!lg.via,'思い出す式の記録が違う');
await p.click('text=ここまで');await p.click('#tab-settings');await p.click('#fmt-choice');ok((await settings(p)).defMode==='choice','いつも選択式が保存されない');
await seed(p,[[ids[5],20,3]]);await open(p);await p.click('text=学習を始める');
q=await card(p);ok(q.kind==='def-choice','いつも選択式なのに安定した語が4択にならない');
await p.click('text=ここまで');await p.click('#tab-settings');await p.click('#fmt-auto');ok((await settings(p)).defMode==='auto','おまかせに戻せない');
const chk=await p.evaluate(()=>['xx','recall','auto','choice',null].map(v=>{const st=v==null?{}:{defMode:v};const r=checkBackup({app:'pmp-trainer',format:1,data:{'pmpv1:cards':'{}','pmpv1:settings':JSON.stringify(st)}});return JSON.parse(r.data['pmpv1:settings']).defMode;}));
console.log('backup defMode',chk);ok(chk[0]===undefined&&chk[1]==='recall'&&chk[2]==='auto'&&chk[3]==='choice'&&chk[4]===undefined,'書き出しファイルの defMode の確かめ方が違う');

// 5) 選択肢の並びは毎回変わり、ひっかけの組み合わせも毎回すこし変わる。説明の長さは正解に近い
const sh=await p.evaluate(()=>{const t=BY_ID['pv']||TERMS[0];const orders=new Set(),sets=new Set(),pos=new Set();
  for(let i=0;i<20;i++){const x=defChoices(t);orders.add(x.join());sets.add([...x].sort().join());pos.add(x.indexOf(t.id));}return {orders:orders.size,sets:sets.size,pos:pos.size};});
console.log('shuffle',sh);ok(sh.orders>=5&&sh.pos>=3,'選択肢の並びが毎回変わらない');ok(sh.sets>=2,'ひっかけの選択肢が毎回同じ');
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
await c.close();

// 6) iPhone SE 幅（320・375）で、ランダムな50語の4択がはみ出さない・読める・押しやすい・長さがそろう
for(const [W,H] of [[320,568],[375,667]]){
  const {c,p,errs}=await mk({...devices['iPhone SE'],viewport:{width:W,height:H},deviceScaleFactor:1});
  await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true}));   // ホーム画面のアプリとして開いた状態（Safariの案内の帯なし）
  await open(p);
  const r=await p.evaluate(()=>{const out={over:[],small:[],short:[],name:[],dup:[],bad:[],len:[],jump:[],firstVis:0,firstTop:[]};const W=innerWidth,H=innerHeight;
    document.body.classList.add('in-session');sess={startTotal:20,done:0,day:dayKey(),extra:false,mini:false};
    const ids=TERMS.map(t=>t.id).sort(()=>Math.random()-.5).slice(0,50);
    const check=(id,phase)=>{for(const el of document.querySelectorAll('body *')){if(el.closest('[hidden]')||el.closest('.sr'))continue;const r=el.getBoundingClientRect();if(r.width&&r.right>W+0.5){out.over.push(phase+':'+id+':'+(el.className||el.tagName));break;}}
      if(document.documentElement.scrollWidth>W) out.over.push(phase+':'+id+':scrollWidth');};
    for(const id of ids){const t=BY_ID[id];renderCard(makeRec(id,'def'),{isNew:true});
      const os=[...document.querySelectorAll('.opt')];const xs=os.map(o=>o.dataset.id);
      if(os.length!==4||new Set(xs).size!==4||xs.filter(x=>x===id).length!==1) out.bad.push(id);
      const txt=os.map(o=>o.querySelector('.tx').textContent);
      if(new Set(txt).size!==4||txt.some((a,i)=>txt.some((b,j)=>i!==j&&sameDef(a,b)))) out.dup.push(id);
      for(const w of [t.ja,t.abbr,t.en,...(t.aliases||[])].filter(x=>x&&x.length>=2)) if(txt.some(x=>x.includes(w))) out.name.push(id+':'+w);
      const inRange=TERMS.filter(o=>o.id!==id&&lenOk(o,t)&&!sameDef(o.definition,t.definition)).length;
      if(inRange>=3&&xs.some(x=>x!==id&&!lenOk(BY_ID[x],t))) out.len.push(id);
      const top0=os[0].getBoundingClientRect().top;check(id,'veiled');
      [...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る').click();
      const r0=os[0].getBoundingClientRect();if(Math.abs(r0.top-top0)>=1) out.jump.push(id);
      for(const o of os){const fs=parseFloat(getComputedStyle(o).fontSize);if(fs<15) out.small.push(id+':'+fs);if(o.getBoundingClientRect().height<44) out.short.push(id);}
      out.firstTop.push(Math.round(r0.top));if(r0.bottom<=H) out.firstVis++;
      check(id,'before');
      os.find(o=>o.dataset.id!==id).click();document.querySelector('#bar .conf button').click();check(id,'after');}
    document.body.classList.remove('in-session');return out;});
  console.log(`${W}x${H}`,'overflow',r.over.slice(0,5),'small',r.small.length,'short',r.short.length,'names',r.name.slice(0,5),'dup',r.dup.length,'bad',r.bad.length,'len',r.len.length,'jump',r.jump.length,'first option fully visible',r.firstVis,'/50, max top',Math.max(...r.firstTop));
  ok(r.over.length===0,`${W}幅ではみ出し: ${r.over.slice(0,5)}`);ok(r.small.length===0,`${W}幅で選択肢の文字が15px未満`);ok(r.short.length===0,`${W}幅で選択肢の高さが44px未満`);
  ok(r.name.length===0,`選択肢に用語名: ${r.name.slice(0,5)}`);ok(r.dup.length===0,`同じような説明が並んだ: ${r.dup.slice(0,5)}`);ok(r.bad.length===0,`選択肢の数・正解の数が違う: ${r.bad.slice(0,5)}`);
  ok(r.len.length===0,`説明の長さが正解と大きく違う選択肢: ${r.len.slice(0,5)}`);ok(r.jump.length===0,`選択肢を出すと画面がずれる: ${r.jump.slice(0,5)}`);
  ok(Math.max(...r.firstTop)<H,`${W}幅で1つ目の選択肢が最初の画面に入らない`);
  if(W===375) ok(r.firstVis===50,`375×667で1つ目の選択肢が全部見えない語がある（${r.firstVis}/50）`);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
  await c.close();}
console.log(fails.length?'CHOICE NG\n- '+fails.join('\n- '):'CHOICE OK');await b.close();process.exit(fails.length?1:0)})();
