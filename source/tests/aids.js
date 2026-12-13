// 解説の見せ方：一言 → 図 → たとえ → 違い → くわしく（畳む）。追加の項目（gist/analogy/diff/steps/parts）は
// tests/fixtures/aids_sample.json の8語分を、読み込んだあとの TERMS に足して確かめる（データ側の作業と独立に確かめられる）。
// ・並び順・EVMの棒（PVは黄）・順序の流れ（タックマン）・式のチップ（チャネル数）・違いの一覧（スコープ・クリープ）
// ・答える前に一言・図・たとえ・違いが出ない（4択・思い出す式・用語を思い出す・状況から選ぶ）。思い出す式では一言も赤シートの下
// ・くわしくは閉じている・追加の項目のない語は今までどおり畳まずに出る・320/375/390幅ではみ出さない・押す所は44px以上
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const AIDS=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/aids_sample.json'),'utf8'));
const T0=new Date('2026-12-13T10:00:00+09:00');
(async()=>{const b=await chromium.launch();
const mk=async({W=390,H=664}={})=>{
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:W,height:H},deviceScaleFactor:1,timezoneId:'Asia/Tokyo',reducedMotion:'reduce'});
  await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  await c.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true}));
  const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.clock.install({time:T0});await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');
  await p.evaluate(A=>{for(const [id,a] of Object.entries(A)) Object.assign(BY_ID[id],a);
    document.body.classList.add('in-session');sess={startTotal:20,done:3,day:dayKey(),extra:false,mini:false};
    const rv=(id,kind,stab)=>{const r=makeRec(id,kind);r.fsrs={...r.fsrs,state:2,stability:stab,difficulty:5,reps:3,due:new Date().toISOString(),last_review:new Date(Date.now()-5*864e5).toISOString()};return r;};
    window.__card={study:id=>renderCard(makeRec(id,'def'),{isNew:true}),choice:id=>renderCard(rv(id,'def',3),{}),recall:id=>renderCard(rv(id,'def',30),{}),rev:id=>renderCard(rv(id,'rev',30),{}),sit:id=>renderCard(rv(id,'sit',30),{})};},AIDS);
  return {c,p,errs};};
const show=(p,k,id)=>p.evaluate(([k,id])=>window.__card[k](id),[k,id]);
const flashText=p=>p.locator('.flash').innerText();
const answerChoice=async(p,id,right=true)=>{await p.locator('#bar button:has-text("選択肢を見る")').click();await p.clock.runFor(300);
  const sel=right?`.opt[data-id="${id}"]`:`.opt:not([data-id="${id}"])`;await p.locator(sel).first().click();await p.clock.runFor(500);await p.locator('.conf button').nth(2).click();await p.clock.runFor(300);};
const order=p=>p.evaluate(()=>{const a=document.querySelector('.flash .ans');if(!a)return null;const kids=[...a.querySelectorAll(':scope > *')];
  const at=sel=>kids.findIndex(x=>x.matches(sel));return {gist:at('.aid-gist'),fig:at('.aid-fig'),ana:at('.aid-ana'),def:at('.aid-def'),diff:at('.aid-diff'),more:at('details.more'),memo:at('details.memo')};});
const leaks=(p,id)=>p.evaluate(id=>{const t=BY_ID[id];const f=document.querySelector('.flash');const txt=f.innerText;
  const out=[];if(f.querySelector('.ans,.aid,.aid-fig,.evm,.steps,.df'))out.push('解説の部品');
  for(const [k,v] of [['gist',t.gist],['analogy',t.analogy]])if(v&&txt.includes(v)){const sh=f.querySelector('.sheet:not(.lift)');if(!(k==='gist'&&sh&&sh.textContent.includes(v)))out.push(k);}
  for(const v of Object.values(t.diff||{}))if(txt.includes(v))out.push('diff');return out;},id);

// 1) 覚える画面：並び順・図の種類・くわしくは閉じる・定義は見える
{const {c,p,errs}=await mk();
  await show(p,'study','pv');let o=await order(p);console.log('pv study order',JSON.stringify(o));
  ok(o&&o.gist>=0&&o.gist<o.fig&&o.fig<o.ana&&o.ana<o.diff&&o.diff<o.more&&o.more<o.memo,'覚える画面の並びが 一言→図→たとえ→違い→くわしく でない: '+JSON.stringify(o));
  ok(o&&o.def>o.ana&&o.def<o.diff,'覚える画面で定義が たとえ と 違い の間にない');
  ok((await flashText(p)).includes(await p.evaluate(()=>BY_ID.pv.definition)),'覚える画面に定義が見えていない');
  const gs=await p.locator('.aid-gist p').evaluate(e=>({fs:parseFloat(getComputedStyle(e).fontSize),fw:getComputedStyle(e).fontWeight}));ok(gs.fs>=20&&Number(gs.fw)>=700,'一言が大きく太くない '+JSON.stringify(gs));
  const evm=await p.evaluate(()=>({rows:[...document.querySelectorAll('.evm-r')].map(r=>r.dataset.row),hi:[...document.querySelectorAll('.evm-r.hi')].map(r=>r.dataset.row),
    bg:getComputedStyle(document.querySelector('.evm-r.hi .evm-b')||document.body).backgroundColor,other:getComputedStyle(document.querySelector('.evm-r:not(.hi) .evm-b')).backgroundColor,
    w:Object.fromEntries([...document.querySelectorAll('.evm-r')].map(r=>[r.dataset.row,r.querySelector('.evm-b').getBoundingClientRect().width]))}));
  console.log('pv evm',JSON.stringify(evm));
  ok(['BAC','PV','EV','AC'].every(k=>evm.rows.includes(k)),'pv にEVMの棒（BAC・PV・EV・AC）がない');
  ok(evm.hi.join()==='PV'&&evm.bg==='rgb(255, 201, 6)'&&evm.other!==evm.bg,'pv の棒が黄色で目立っていない');
  ok(Math.abs(evm.w.PV/evm.w.BAC-0.8)<0.02&&Math.abs(evm.w.EV/evm.w.BAC-0.6)<0.02,'棒の長さが例の値に比例していない');
  ok(await p.locator('details.more').evaluate(d=>!d.open)&&await p.locator('details.more .point').isHidden(),'くわしくが最初から開いている');
  ok(/くわしく（.*試験での要点.*）/.test(await p.locator('details.more summary').innerText()),'くわしくの見出しに中身の案内がない');
  await p.locator('details.more summary').click();ok(await p.locator('details.more .point').isVisible(),'くわしくを押しても開かない');
  // CV：比べる2本（EV・AC）と差の区間、式
  await show(p,'study','cv');const cv=await p.evaluate(()=>({op:[...document.querySelectorAll('.evm-r.op')].map(r=>r.dataset.row),gap:!!document.querySelector('.evm-r[data-row="AC"] .evm-g.hi'),cap:document.querySelector('.evm-calc').innerText}));
  console.log('cv evm',JSON.stringify(cv));ok(cv.op.sort().join()==='AC,EV'&&cv.gap&&/CV = EV − AC/.test(cv.cap)&&/−150/.test(cv.cap),'CV の図に比べる相手・差・式がない');
  // タックマン：順序の流れ
  await show(p,'study','tuckman');const st=await p.locator('.steps li').allInnerTexts();console.log('tuckman steps',st.map(x=>x.replace(/\n/g,' ')).join(' | '));
  ok(st.length===5&&/^1\s*成立期/.test(st[0])&&/^5\s*解散期/.test(st[4]),'タックマンの段階の流れが出ない');
  o=await order(p);ok(o.gist<o.fig&&o.fig<o.ana&&o.diff===-1,'タックマンの並びが違う '+JSON.stringify(o));
  // コミュニケーション・チャネル数：式のチップと意味
  await show(p,'study','communication_channels');const fx=await p.evaluate(()=>({s:[...document.querySelectorAll('.fx-line .fx-s')].map(x=>x.textContent),l:[...document.querySelectorAll('.fx-key dd')].map(x=>x.textContent),k:[...document.querySelectorAll('.fx-key dt')].map(x=>x.textContent),line:document.querySelector('.fx-line').innerText}));
  console.log('channels formula',JSON.stringify(fx));
  ok(fx.s.join()==='チャネル数,n,n'&&fx.k.join()==='チャネル数,n'&&fx.l.join()==='連絡経路の数,PMを含む人数'&&/チャネル数\s*=\s*n\s*\(\s*n\s*− 1\)\s*÷ 2/.test(fx.line),'チャネル数の式が記号のチップと意味で出ない');
  ok(await p.locator('.fx-key').evaluate((k,l)=>k.getBoundingClientRect().top>=document.querySelector('.fx-line').getBoundingClientRect().bottom-1),'記号の意味が式の下にない');
  ok(await p.locator('.ans .formula').count()===0,'式が図と別にもう一度出ている');
  // スコープ・クリープ：違いの一覧（この用語を起点に）
  await show(p,'study','scope_creep');const df=await p.evaluate(()=>[...document.querySelectorAll('.df li')].map(li=>li.innerText.replace(/\n/g,' ')));
  console.log('scope_creep diff',JSON.stringify(df));
  ok(df.length===3&&/スコープ・クリープ/.test(df[0])&&await p.locator('.df .df-me .chip.me').count()===1&&/ゴールド・プレーティング/.test(df[1]+df[2])&&/変更要求/.test(df[1]+df[2]),'スコープ・クリープの違いの一覧が想定と違う');
  ok(await p.locator('.aid-diff').evaluate(e=>!e.closest('details')),'違いの一覧が畳まれている');
  // 追加の項目のない語：今までどおり（定義・要点・具体例・混同に注意・メモ）。畳まない、空の見出しなし
  await show(p,'study','risk_register');const plain=await p.evaluate(()=>{const a=document.querySelector('.flash .ans');return {aids:a.classList.contains('aids'),more:!!a.querySelector('details.more'),aid:a.querySelectorAll('.aid,.aid-fig').length,
    labs:[...a.querySelectorAll('.lab')].map(x=>x.textContent),txt:a.innerText,point:!!a.querySelector('.point')&&a.querySelector('.point').getBoundingClientRect().height>0};});
  console.log('plain labels',plain.labs.join(','));
  ok(!plain.aids&&!plain.more&&plain.aid===0&&plain.point,'追加の項目のない語が今までどおりに出ない');
  ok(plain.labs.join()==='説明,試験での要点,具体例,混同に注意','追加の項目のない語の見出しが違う: '+plain.labs.join());
  ok(!/undefined|null|NaN/.test(plain.txt),'追加の項目のない語に undefined などが出る');
  // 追加の項目はないがEVMの図がある語（AC）：図は出し、畳まない
  await show(p,'study','ac');ok(await p.locator('.evm-r.hi[data-row="AC"]').count()===1&&await p.locator('details.more').count()===0,'AC に図が出ない・畳まれている');
  // メモ：今までどおり（書いたら開いた状態で出る）
  await p.evaluate(()=>{S.memos.pv='前の案件の月次報告';});await show(p,'study','pv');
  ok(await p.locator('details.memo').evaluate(d=>d.open)&&await p.locator('#memo-pv').inputValue()==='前の案件の月次報告','メモが開いた状態で出ない');
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 2) 答える前に出さない：4択・思い出す式・用語を思い出す・状況から選ぶ
{const {c,p,errs}=await mk();
  for(const id of ['pv','scope_creep','tuckman','communication_channels']){
    await show(p,'choice',id);let l=await leaks(p,id);ok(l.length===0,`${id} 4択（選択肢の前）に答えが出ている: ${l}`);
    await p.locator('#bar button:has-text("選択肢を見る")').click();await p.clock.runFor(300);l=await leaks(p,id);ok(l.length===0,`${id} 4択（選択肢）に答えが出ている: ${l}`);
    await p.locator(`.opt[data-id="${id}"]`).click();l=await leaks(p,id);ok(l.length===0,`${id} 4択（自信）に答えが出ている: ${l}`);
    await p.clock.runFor(500);await p.locator('.conf button').nth(2).click();await p.clock.runFor(300);
    const o=await order(p);ok(o&&o.gist>=0&&o.def>o.gist&&(o.more===-1||o.more>o.def),`${id} 4択の答えの並びが違う ${JSON.stringify(o)}`);
    ok((await p.locator('.flash .ans').innerText()).includes(await p.evaluate(id=>BY_ID[id].definition,id)),`${id} 4択の答えに正しい定義が見えない`);
    await show(p,'recall',id);l=await leaks(p,id);ok(l.length===0,`${id} 思い出す式（答える前）に答えが出ている: ${l}`);
    const sh=await p.evaluate(()=>{const g=document.querySelector('.sheet .ink.gist');return g?{hid:g.getAttribute('aria-hidden'),lift:document.querySelector('.sheet').classList.contains('lift')}:null;});
    ok(sh&&sh.hid==='true'&&!sh.lift,`${id} 思い出す式で一言が赤シートの下にない`);
    await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await p.clock.runFor(300);
    const after=await p.evaluate(id=>{const t=BY_ID[id];return {lift:document.querySelector('.sheet').classList.contains('lift'),gists:document.querySelector('.flash').innerText.split(t.gist).length-1,fig:!!document.querySelector('.flash .ans .aid-fig, .flash .ans .aid-ana')};},id);
    ok(after.lift&&after.gists===1&&after.fig,`${id} 思い出す式でめくったあとの解説が違う ${JSON.stringify(after)}`);
    await show(p,'rev',id);l=await leaks(p,id);ok(l.length===0,`${id} 用語を思い出す（答える前）に答えが出ている: ${l}`);
    await show(p,'sit',id);l=await leaks(p,id);ok(l.length===0,`${id} 状況から選ぶ（答える前）に答えが出ている: ${l}`);
    await p.locator('.opt').first().click();l=await leaks(p,id);ok(l.length===0,`${id} 状況から選ぶ（自信）に答えが出ている: ${l}`);
    await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await p.clock.runFor(300);
    const so=await order(p);ok(so&&so.gist>=0&&so.gist<so.def,`${id} 状況から選ぶの答えに一言がない ${JSON.stringify(so)}`);
  }
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 3) はみ出し・押す所44px（320/375/390）
for(const [W,H] of [[320,568],[375,667],[390,664]]){
  const {c,p,errs}=await mk({W,H});const bad=[],small=[];
  const look=async name=>{const r=await p.evaluate(()=>{const W=innerWidth;const bad=[];for(const el of document.querySelectorAll('body *')){if(el.closest('[hidden]'))continue;const r=el.getBoundingClientRect();if(r.width&&(r.right>W+0.5||r.left<-0.5)){bad.push((el.className||el.tagName)+':'+(el.textContent||'').slice(0,16));if(bad.length>3)break;}}
      for(const el of document.querySelectorAll('.flash .ans *'))if(el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).overflow!=='visible')bad.push('切れる:'+el.className);
      if(document.documentElement.scrollWidth>W)bad.push('scrollWidth '+document.documentElement.scrollWidth);
      const small=[...document.querySelectorAll('button,summary,input,textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&(r.height<44||r.width<44);}).map(e=>e.textContent.trim().slice(0,12)+':'+Math.round(e.getBoundingClientRect().height));
      return {bad,small};});
    if(r.bad.length)bad.push(name+': '+r.bad.join(','));if(r.small.length)small.push(name+': '+r.small.join(','));};
  for(const id of Object.keys(AIDS)){
    await show(p,'study',id);await look(id+' 覚える');
    await p.evaluate(()=>{const d=document.querySelector('details.more');if(d)d.open=true;});await look(id+' 覚える（くわしく）');
    await show(p,'choice',id);await answerChoice(p,id,false);await look(id+' 4択（不正解）');
  }
  for(const id of ['cv','sv','cpi','spi','eac','etc','vac','tcpi','eac_atypical','eac_cpi_spi','percent_complete','ac','bac']){await show(p,'study',id);await look(id+' EVM');}
  console.log(`${W}x${H}`,'overflow',bad.length,bad.slice(0,3),'| small',small.length,small.slice(0,3));
  ok(bad.length===0,`${W}幅ではみ出し: ${bad.slice(0,4).join(' / ')}`);ok(small.length===0,`${W}幅で44px未満の押す所: ${small.slice(0,4).join(' / ')}`);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

console.log(fails.length?'AIDS NG\n- '+fails.join('\n- '):'AIDS OK');await b.close();process.exit(fails.length?1:0)})().catch(e=>{console.log('AIDS NG',e);process.exit(1);});
