// 画面の作り：今日の画面は「今日の分の1行」と開始ボタンが最初の画面に入る／0の項目を出さない／見込みと7日の予定は分析に／
// スタンプカードは直近4週・始めた週より前を出さない／はみ出さない（320・375・390）／押せる所は44px以上／動きは短く、減らす設定で止まる
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const T0=new Date('2026-12-13T10:00:00+09:00');   // 日曜
const logsFrom=(from,to,skip=[])=>{const o={};const mk=(d,n)=>Array.from({length:n},(_,i)=>({t:new Date(`${d}T08:${String(i%60).padStart(2,'0')}:00+09:00`).toISOString(),c:'x:def',k:'def',r:3,ok:true}));
  for(let t=new Date(from+'T12:00:00+09:00');t<=new Date(to+'T12:00:00+09:00');t=new Date(t.getTime()+864e5)){const k=t.toISOString().slice(0,10);if(!skip.includes(k))o['pmpv1:log:'+k]=JSON.stringify(mk(k,30));}return o;};
const SET={exam:'2027-03-14',examSet:true,planTime:'07:30',planPlace:'朝の通勤電車で'};
(async()=>{const b=await chromium.launch();
const mk=async({W=390,H=664,store={},motion='reduce',time=T0}={})=>{
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:W,height:H},deviceScaleFactor:1,timezoneId:'Asia/Tokyo',reducedMotion:motion});
  await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  await c.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true}));
  const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.clock.install({time});await p.goto(U);
  await p.evaluate(st=>{localStorage.clear();for(const [k,v] of Object.entries(st))localStorage.setItem(k,v);},store);
  await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');return {c,p,errs};};
const overflow=p=>p.evaluate(()=>{const W=innerWidth;const bad=[];for(const el of document.querySelectorAll('body *')){if(el.closest('[hidden]')||el.closest('.sr'))continue;const r=el.getBoundingClientRect();if(r.width&&(r.right>W+0.5||r.left<-0.5)){bad.push((el.className||el.tagName)+':'+(el.textContent||'').slice(0,16));if(bad.length>4)break;}}
  for(const x of document.querySelectorAll('.grades .btn,.conf .btn'))if(x.scrollWidth>x.clientWidth+0.5)bad.push('文字が切れる:'+x.textContent);
  if(document.documentElement.scrollWidth>W)bad.push('scrollWidth '+document.documentElement.scrollWidth);return bad;});
const smallTargets=p=>p.evaluate(()=>[...document.querySelectorAll('button,input:not([type=file]),select,a[href]')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height||e.closest('[hidden]'))return false;return r.height<44||r.width<44;}).map(e=>(e.textContent||e.id||e.type).trim().slice(0,16)+':'+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)));
const hasStats=p=>p.locator('#view .stat').count();

// 1) iPhone 13：今日の画面の最初の画面に、1行のまとめと開始ボタン。0の項目なし。見込みと7日の予定は出さない
const reviewCards=()=>{const o={};['pv','ev','ac'].forEach((id,i)=>{o[id+':def']={id:id+':def',note:id,kind:'def',okDays:['2026-12-10'],suspended:false,leech:false,firstSeen:'2026-12-05T00:00:00.000Z',
  fsrs:{due:new Date(Date.parse('2026-12-15T09:00:00+09:00')+i*864e5).toISOString(),stability:4,difficulty:5,elapsed_days:3,scheduled_days:4,reps:3,lapses:0,learning_steps:0,state:2,last_review:'2026-12-11T00:00:00.000Z'}};});return JSON.stringify(o);};
{const {c,p,errs}=await mk({store:{...logsFrom('2026-12-01','2026-12-12',['2026-12-08']),'pmpv1:cards':reviewCards(),'pmpv1:settings':JSON.stringify({...SET,fullDays:['2026-12-02','2026-12-03','2026-12-09','2026-12-10']})}});
  const r=await p.evaluate(()=>{const H=innerHeight;const nav=document.querySelector('nav.tabs').getBoundingClientRect().top;const s=document.getElementById('today-sum');const btn=[...document.querySelectorAll('#view button')].find(x=>x.textContent==='学習を始める');
    return {sum:s?s.innerText:null,sumBottom:s?s.getBoundingClientRect().bottom:1e9,btnBottom:btn?btn.getBoundingClientRect().bottom:1e9,nav,H,parts:s?[...s.querySelectorAll('b')].map(x=>x.textContent):[]};});
  console.log('home summary:',r.sum,'| sum bottom',Math.round(r.sumBottom),'button bottom',Math.round(r.btnBottom),'nav top',Math.round(r.nav));
  ok(r.sum&&/新しい用語/.test(r.sum)&&/約\s*\d+\s*分/.test(r.sum),'今日の1行のまとめがない');
  ok(!/次の段階/.test(await p.locator('#view').innerText()),'「次の段階」の言い方が残っている');
  ok(await p.locator('#plan-mini').count()===1&&await p.locator('#view .presets').count()===0,'予定を決めたあとも今日の画面に編集欄が全部出ている');
  await p.click('#plan-mini button:has-text("変更")');
  ok(await p.locator('#plan-mini .presets').count()>0&&await p.locator('#plan-mini [aria-expanded="true"]').count()===1&&await p.locator('#if-when').count()===1,'「変更」で予定とつまずいた日の計画の編集欄が開かない');
  await p.click('#plan-mini button:has-text("閉じる")');ok(await p.locator('#plan-edit').isHidden(),'「閉じる」で編集欄が閉じない');
  ok(r.sumBottom<=r.nav&&r.btnBottom<=r.nav,'iPhone 13 で、まとめと「学習を始める」が最初の画面に入らない');
  ok(r.parts.length>0&&r.parts.every(x=>Number(x)>0),'まとめに0の項目がある: '+r.parts);
  ok(!/(^|[^\d])0\s*(語|分)/.test(r.sum||''),'まとめに「0語」がある: '+r.sum);
  ok(await hasStats(p)===0,'今日の画面に0の数字の札が残っている');
  const home=await p.locator('#view').innerText();
  ok(!home.includes('試験日に思い出せる見込み')&&!home.includes('今後7日の復習予定'),'見込み・7日の予定が今日の画面に残っている');
  // スタンプカード：最初の学習日（12/1・火）の週から。12/13は日曜なので2週＝14マス
  const days=await p.locator('.stamps .d').evaluateAll(xs=>xs.map(x=>x.dataset.day));
  console.log('stamp cells',days.length,days[0],'…',days[days.length-1]);
  ok(days.length===14&&days[0]==='2026-11-30'&&days[days.length-1]==='2026-12-13','スタンプカードが始めた週からになっていない: '+days.length+' '+days[0]);
  ok(await p.locator('.stamps .d[role="img"][aria-label]').count()===days.length,'スタンプのマスに読み上げの名前がない');
  ok(await p.locator('.stamps .d[aria-label$="花丸"]').count()===4&&await p.locator('.legend').count()===1,'花丸・凡例が出ていない');
  // 分析：見込みと7日の予定がある
  await p.click('#tab-stats');await p.waitForSelector('#week-review');
  ok(await p.locator('#readiness h2:has-text("試験日に思い出せる見込み")').count()===1,'分析に試験日に思い出せる見込みがない');
  ok(await p.locator('#review-week h2:has-text("今後7日の復習予定")').count()===1,'分析に今後7日の復習予定がない');
  const order=await p.evaluate(()=>{const ids=[...document.querySelectorAll('#view section')].map(s=>s.id);return [ids.indexOf('week-review'),ids.indexOf('readiness'),ids.indexOf('review-week')];});
  ok(order[0]===0&&order[1]===1&&order[2]===2,'分析の並びが ふりかえり→見込み→7日の予定 でない: '+order);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 2) 始めたばかりの人：数字のない欄は短い案内にする（0%や空の棒を並べない）。スタンプカードは今週だけ
{const {c,p,errs}=await mk({store:{'pmpv1:settings':JSON.stringify(SET)}});
  const sum=await p.locator('#today-sum').innerText();console.log('new user summary:',sum);
  ok(!/(^|[^\d])0\s*(語|分)/.test(sum)&&!/復習/.test(sum),'初日のまとめに0の項目・復習がある: '+sum);
  ok(await p.locator('.stamps .d').count()===7,'初日のスタンプカードが今週の7マスでない');
  await p.click('#tab-stats');await p.waitForSelector('#week-review');
  const rd=await p.locator('#readiness').innerText();
  ok(/数日で、ここに記録が育ちます/.test(rd)&&!/0%/.test(rd)&&await p.locator('#readiness .bar').count()===0,'見込みが空のときに0%が並ぶ: '+rd.replace(/\n/g,' '));
  const secs=await p.locator('#view section').evaluateAll(xs=>xs.map(x=>x.querySelector('h2').textContent));console.log('new user stats sections',secs);
  ok(secs.join()==='今週のふりかえり,試験日に思い出せる見込み,学習の量'&&await p.locator('#stats-later').count()===1,'記録が少ないうちの分析が ふりかえり・見込み・学習の量＋案内1つ になっていない');
  ok(await p.locator('#view .empty').count()===4,'記録のない欄の案内の数が違う');
  ok(await p.locator('#week-review').innerText().then(t=>(t.match(/今週はこれから/g)||[]).length===1&&t.split('\n').filter(Boolean).length===2),'週のふりかえりの案内が重なっている');
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 2b) 開始日が先の日付で記録なし：今週のスタンプカードは出す。新しい週の最初の「先週のふりかえり」は0の項目を出さない
{const {c,p,errs}=await mk({store:{'pmpv1:settings':JSON.stringify({...SET,startDay:'2027-01-10'})}});
  ok(await p.locator('.stamps .d').count()===7,'開始日が先の日付だとスタンプカードが空になる');await c.close();}
{const {c,p,errs}=await mk({time:new Date('2026-12-14T10:00:00+09:00'),store:{...logsFrom('2026-12-08','2026-12-13'),'pmpv1:settings':JSON.stringify(SET)}});
  const lw=await p.locator('#last-week').innerText().catch(()=>'');console.log('last week card:',lw.replace(/\n/g,' / '));
  ok(/学習した日/.test(lw)&&!/新しく始めた用語/.test(lw),'先週のふりかえりに0の項目が出る');
  ok(await p.locator('#last-week .wk-nums b').evaluateAll(xs=>xs.every(x=>getComputedStyle(x).color==='rgb(255, 255, 255)')),'先週のふりかえりの数字が黄色のまま');
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 2c) iPhone SE（320×568、ホーム画面のアプリ・試験日あり）：ふだんの朝も休み明けの日も、2つの開始ボタンが下のタブより上に全部入る
const startVisible=p=>p.evaluate(()=>{const nav=document.querySelector('nav.tabs').getBoundingClientRect().top;
  return ['学習を始める','まず5問だけ'].map(t=>{const x=[...document.querySelectorAll('#view button')].find(e=>e.textContent===t);return x?Math.round(x.getBoundingClientRect().bottom-nav):'なし';});});
for(const [name,store] of [
  ['ふだんの朝',{...logsFrom('2026-12-01','2026-12-12'),'pmpv1:settings':JSON.stringify(SET)}],
  ['休み明け',{...logsFrom('2026-11-20','2026-12-08'),'pmpv1:settings':JSON.stringify(SET)}],
  ['休み明け・もし〜なら',{...logsFrom('2026-11-20','2026-12-08'),'pmpv1:settings':JSON.stringify({...SET,ifThen:{when:'やる気が出ない',then:'まず5問だけやる'}})}]]){
  const {c,p,errs}=await mk({W:320,H:568,store});
  const v=await startVisible(p);const cb=await p.locator('#welcome-back').count();console.log('SE',name,'button bottom - tab top',v,'comeback',cb);
  ok(name==='ふだんの朝'||cb===1,`SE ${name}: 休み明けの案内が出ない`);
  ok(v.every(x=>typeof x==='number'&&x<=0),`SE ${name}: 開始ボタンが下のタブにかかる・隠れる (${v})`);
  ok(await p.locator('.band .plan').isHidden()&&await p.locator('.short-plan').isVisible(),`SE ${name}: 予定の1行が今日の欄に移っていない`);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 3) ずっと続けている人：スタンプカードは直近4週（28マス）まで
{const {c,p,errs}=await mk({store:{...logsFrom('2026-10-01','2026-12-12'),'pmpv1:settings':JSON.stringify({...SET,startDay:'2026-10-01'})}});
  const days=await p.locator('.stamps .d').evaluateAll(xs=>xs.map(x=>x.dataset.day));console.log('long user stamp cells',days.length,days[0]);
  ok(days.length===28&&days[0]==='2026-11-16','スタンプカードが直近4週でない: '+days.length+' '+days[0]);
  // その日の分が終わった：落ち着いた「済」の表示。まとめは出さない
  await p.evaluate(()=>{S.days[dayKey()]=500;renderHome();});
  ok(await p.locator('#view button:has-text("続けて残りもやる")').evaluate(x=>!x.classList.contains('primary')),'今日の分を終えた日の「続けて残りもやる」が赤い主役のボタン');
  await p.evaluate(()=>{delete S.days[dayKey()];S.settings.newOverride=0;renderHome();});
  const done=await p.locator('#view .done').count();const t=await p.locator('#view').innerText();
  ok(/今日やる分はありません/.test(t)&&done===1&&await p.locator('#view .btn.primary').count()===0&&await p.locator('#today-sum').count()===0,'予定のない日に落ち着いた表示にならない');
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 4) 320・375・390 幅：今日・分析・設定・各カード（覚える・4択・思い出す・用語を思い出す・状況から選ぶ）がはみ出さない、押せる所は44px以上
for(const [W,H] of [[320,568],[375,667],[390,664]]){
  const {c,p,errs}=await mk({W,H,store:{...logsFrom('2026-12-01','2026-12-12'),'pmpv1:settings':JSON.stringify(SET)}});
  const bad=[];const small=[];
  const look=async name=>{const o=await overflow(p);if(o.length)bad.push(name+': '+o.join(','));const s=await smallTargets(p);if(s.length)small.push(name+': '+s.slice(0,4).join(','));};
  await look('今日');await p.click('#tab-stats');await p.waitForSelector('#week-review');await look('分析');
  await p.click('#tab-settings');await look('設定');
  // 新しい人の今日の画面（計画を決める欄つき）
  await p.evaluate(()=>{delete S.settings.planTime;renderHome();});await look('今日（計画の欄）');
  const kinds=await p.evaluate(()=>{const t=TERMS.find(x=>x.situation&&x.formula&&(x.confusable||[]).length)||TERMS.find(x=>x.situation);
    document.body.classList.add('in-session');sess={startTotal:20,done:3,day:dayKey(),extra:false,mini:false};
    const rv=(kind,stab)=>{const r=makeRec(t.id,kind);r.fsrs={...r.fsrs,state:2,stability:stab,difficulty:5,reps:3,due:new Date().toISOString(),last_review:new Date(Date.now()-5*864e5).toISOString()};return r;};
    window.__cards={study:()=>renderCard(makeRec(t.id,'def'),{isNew:true}),choice:()=>renderCard(rv('def',3),{}),recall:()=>renderCard(rv('def',30),{}),rev:()=>renderCard(rv('rev',30),{}),sit:()=>renderCard(rv('sit',30),{})};
    return Object.keys(window.__cards);});
  for(const k of kinds){
    await p.evaluate(k=>window.__cards[k](),k);const kind=await p.locator('.flash').getAttribute('data-kind');await look(`カード ${k}（${kind}）`);
    if(k==='choice'){await p.locator('#bar button:has-text("選択肢を見る")').click();await look('カード 4択（選択肢）');await p.locator('.opt').first().click();await look('カード 4択（自信）');await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await look('カード 4択（答え）');}
    if(k==='recall'||k==='rev'){await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await look(`カード ${k}（答え）`);}
    if(k==='sit'){await p.locator('.opt').first().click();await p.clock.runFor(500);await p.locator('.conf button').nth(1).click();await look('カード 状況（答え）');}
  }
  console.log(`${W}x${H}`,'overflow',bad.length,bad.slice(0,3),'| small targets',small.length,small.slice(0,3));
  ok(bad.length===0,`${W}幅ではみ出し: ${bad.slice(0,4).join(' / ')}`);ok(small.length===0,`${W}幅で44px未満の押す所: ${small.slice(0,4).join(' / ')}`);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 5) 動き：カードの出方・正解の印・スタンプは250ms以内。動きを減らす設定では止まる。5問目でスタンプの知らせ
for(const motion of ['no-preference','reduce']){
  const {c,p,errs}=await mk({motion,store:{'pmpv1:settings':JSON.stringify(SET)}});
  await p.click('text=学習を始める');
  const an=await p.evaluate(()=>{const f=document.querySelector('.flash');const cs=getComputedStyle(f);return {name:cs.animationName,dur:parseFloat(cs.animationDuration)};});
  console.log(motion,'card animation',JSON.stringify(an));
  if(motion==='reduce') ok(an.name==='none','動きを減らす設定でもカードが動く');
  else ok(an.name!=='none'&&an.dur<=0.25,'カードの出方が250msを超える、または動きがない');
  const longest=await p.evaluate(()=>{let mx=0;for(const sh of document.styleSheets){try{for(const r of sh.cssRules){const t=r.cssText;for(const d of t.matchAll(/(?:animation|transition):([^;}]*)/g))for(const m of d[1].matchAll(/([\d.]+)(m?s)\b/g)){mx=Math.max(mx,parseFloat(m[1])*(m[2]==='ms'?0.001:1));}}}catch(e){}}return mx;});
  ok(longest<=0.25,'250msを超える動きがある: '+longest);
  // 5問答えたところでスタンプの知らせ（その日の分を全部ではまだない）
  let stampNew=0;
  for(let i=0;i<6;i++){
    if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
    else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.clock.runFor(500);await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
      if(motion==='no-preference'&&i<2){const pa=await p.evaluate(()=>getComputedStyle(document.querySelector('.opt.right')).animationName);ok(pa!=='none','正解の選択肢に短い印の動きがない');}
      if(motion==='reduce'){const pa=await p.evaluate(()=>getComputedStyle(document.querySelector('.opt.right')).animationName);ok(pa==='none','動きを減らす設定でも正解の印が動く');}
      await p.locator('.grades button').nth(1).click();}
    else {await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
    if(i===3) ok(await p.locator('.flash .qstamp').count()===0,'4問目までにスタンプが出ている');
    if(i===4){stampNew=await p.locator('.flash .qstamp.new svg.hanko').count();
      ok(await p.locator('.toast').count()===0,'5問目で画面の上に知らせが重なる');
      ok(await p.locator('.flash .qstamp').getAttribute('aria-hidden')==='true','カードのスタンプが読み上げを割り込む');
      const an=await p.locator('.flash .qstamp svg').evaluate(x=>getComputedStyle(x).animationName);ok(motion==='reduce'?an==='none':an==='press','カードのスタンプの押す動きが設定どおりでない: '+an);}
    if(i===5) ok(await p.locator('.flash .qstamp').count()===1&&await p.locator('.flash .qstamp.new').count()===0,'6問目でスタンプが消える・また押される');
    await p.clock.runFor(30000);}
  console.log(motion,'stamp on the card after 5:',stampNew);
  ok(stampNew===1,'5問目のあとのカードに今日のスタンプが押されない');
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

console.log(fails.length?'DESIGN NG\n- '+fails.join('\n- '):'DESIGN OK');await b.close();process.exit(fails.length?1:0)})().catch(e=>{console.log('DESIGN NG',e);process.exit(1);});
