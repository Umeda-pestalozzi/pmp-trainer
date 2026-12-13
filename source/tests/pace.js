// 実際のペースに合わせた1日の上限：遅い人（約35秒）・速い人（約12秒）・記録が少ない人で、上限と設定画面の1行を確かめる。
// あわせて、予定より遅い人への見通しの文言と、設定の保存で「いつ・どこで」「もし〜なら」が消えないことも確かめる
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const NOW='2026-12-13T08:00:00+09:00';
// 直近7日（12/6〜12/12）に、1日 n問を sec 秒間隔（関数なら i 番目の間隔）で答えた記録を作る。途中に5分の休憩（無視されるはず）を1回入れる
const seed=(sec,n,days=7)=>{const gap=typeof sec==='function'?sec:()=>sec;const o={};for(let d=1;d<=days;d++){const base=new Date(new Date(NOW).getTime()-d*864e5+12*3600e3);const k=new Date(base.getTime()+9*3600e3).toISOString().slice(0,10);
  const es=[];let t=base.getTime();for(let i=0;i<n;i++){if(i===Math.floor(n/2))t+=300e3;es.push({t:new Date(t).toISOString(),c:'x'+i+':def',k:'def',r:3,cf:3,ms:8000,ok:true});t+=gap(i)*1000;}
  o['pmpv1:log:'+k]=JSON.stringify(es);}return o;};
// 20日前の記録（直近2週間に入らないので使われないはず）
const old=(sec,n)=>{const base=new Date(new Date(NOW).getTime()-20*864e5);const es=[];for(let i=0;i<n;i++)es.push({t:new Date(base.getTime()+i*sec*1000).toISOString(),c:'y'+i+':def',k:'def',r:3,cf:3,ms:1000,ok:true});return {['pmpv1:log:'+new Date(base.getTime()+9*3600e3).toISOString().slice(0,10)]:JSON.stringify(es)};};
(async()=>{const b=await chromium.launch();const errs=[];
const scenario=async(name,store,minutes,expectLine,expectCap,extra)=>{
  const c=await b.newContext({...devices['iPhone 13'],timezoneId:'Asia/Tokyo'});
  await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+String(e)));
  await p.clock.install({time:new Date(NOW)});
  await p.addInitScript(({store,minutes})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.clear();
    for(const[k,v]of Object.entries(store))localStorage.setItem(k,v);
    localStorage.setItem('pmpv1:settings',JSON.stringify({exam:'2027-03-14',examSet:true,minutes,planned:700,newOverride:60,startDay:'2026-12-06',...(store['pmpv1:settings']?JSON.parse(store['pmpv1:settings']):{})}));},{store,minutes});
  await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');
  const home=await p.locator('main, body').first().innerText();ok(!/取り戻せる/.test(home),`${name}: 「取り戻せる」の文言が残っている`);
  if(extra&&await extra(p)==='stop'){await c.close();return;}
  await p.click('#tab-settings');const line=await p.locator('#pace-line').innerText();console.log(name,'| line:',line);
  ok(line===expectLine,`${name}: 設定の1行が違う（${line}）`);
  if(expectCap==null){await c.close();return;}
  await p.click('#tab-home');await p.click('text=学習を始める');
  let n=0;for(;n<300;n++){
    if(await p.locator('text=今日の画面に戻る').count())break;
    if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
     else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(1).click();}
     else if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
      if(await p.locator('#bar button:has-text("次へ")').count())await p.locator('#bar button:has-text("次へ")').click();else await p.locator('.grades button').nth(1).click();}
    else{await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
    await p.clock.runFor(60000);}
  console.log(name,'| answered',n);ok(n===expectCap,`${name}: ${minutes}分設定で${expectCap}問で区切られない(${n})`);
  const full=(await p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'))).fullDays||[];
  ok(full.includes('2026-12-13'),`${name}: 上限に届いたのに花丸が付かない`);
  await c.close();};
const FALL='まだ記録が少ないので、1問20秒として計算しています。';
// 遅い人：35秒 → 10分で 600/35≈17問。学習時間の入力を変えると1行がその場で変わり、保存しても「いつ・どこで」「もし〜なら」が消えない
await scenario('slow',{...seed(35,15),...old(12,100)},10,'1問あたり約35秒のペースです（直近2週間）。10分なら1日約17問です。',17,async p=>{
  await p.click('#tab-settings');
  await p.locator('button',{hasText:'夕食のあとに'}).first().click();await p.locator('button',{hasText:'やる気が出ない'}).first().click();await p.locator('button',{hasText:'まず5問だけやる'}).first().click();
  await p.click('text=これで決める');
  await p.fill('#set-min','30');const live=await p.locator('#pace-line').innerText();console.log('slow | live line:',live);
  ok(live==='1問あたり約35秒のペースです（直近2週間）。30分なら1日約51問です。',`slow: 学習時間を変えても1行が変わらない（${live}）`);
  ok(await p.locator('#set-min').getAttribute('aria-describedby')==='pace-line','slow: 学習時間の入力に aria-describedby がない');
  await p.click('text=保存する');
  const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));console.log('slow | saved',st.minutes,st.planTime,JSON.stringify(st.ifThen));
  ok(st.minutes===30,'slow: 学習時間が保存されない');ok(st.planTime==='20:00'&&st.planPlace==='夕食のあとに','slow: 設定の保存で「いつ・どこで」が消えた');
  ok(st.ifThen&&st.ifThen.when==='やる気が出ない'&&st.ifThen.then==='まず5問だけやる','slow: 設定の保存で「もし〜なら」が消えた');
  await p.fill('#set-min','10');await p.click('text=保存する');await p.click('#tab-home');});
// 速い人：12秒 → 10分で 600/12=50問
await scenario('fast',{...seed(12,15),...old(35,100)},10,'1問あたり約12秒のペースです（直近2週間）。10分なら1日約50問です。',50);
// 平均を使う：速い10秒の間隔が多くても、遅い60秒の間隔を足し込む（中央値なら10秒）。休憩をはさむ1つを除いて (10×9+60×5)/14 ≈ 28秒
await scenario('mean',seed(i=>i%15<10?10:60,16),30,'1問あたり約28秒のペースです（直近2週間）。30分なら1日約64問です。',null);
// 記録が少ない（7日×9問 = 56間隔 < 60）→ 20秒のまま：5分で15問
await scenario('few',seed(12,9),5,FALL+'5分なら1日約15問です。',15);
// 直近2週間より前の記録しかない → 20秒のまま
await scenario('old',old(12,200),5,FALL+'5分なら1日約15問です。',null);
// 記録なし → 20秒のまま：5分で15問
await scenario('none',{},5,FALL+'5分なら1日約15問です。',15);
// 遅い人で予定より遅れている：今のペースでの見通しを出す（試験の3週間前に新規は止まるので「取り戻せる」とは言わない）
const behind={...seed(35,15),'pmpv1:settings':JSON.stringify({startDay:'2026-11-13'})};
await scenario('behind',behind,30,null,null,async p=>{
  const cards=await p.evaluate(()=>{const o={};TERMS.slice(0,60).forEach((t,i)=>{const r=makeRec(t.id,'def');const fs=new Date(Date.parse('2026-12-01T12:00:00+09:00')+Math.floor(i/5)*864e5).toISOString();
    o[r.id]={...r,firstSeen:fs,fsrs:{...r.fsrs,state:2,due:'2027-01-20T00:00:00.000Z',stability:40,difficulty:5,reps:3,last_review:fs}};});return o;});
  await p.evaluate(c=>localStorage.setItem('pmpv1:cards',JSON.stringify(c)),cards);
  await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');
  const txt=await p.locator('body').innerText();const m=txt.match(/今のペースだと、試験までに始められるのは約(\d+)語です。[^\n]*?全部に届かせるなら、1日あと約(\d+)分/);
  console.log('behind |',m?m[0]:txt.split('\n').filter(l=>/予定|ペース/.test(l)).join(' / '));
  const total=await p.evaluate(()=>TERMS.length);
  // 直近14日で60語 → 1日約4.3語 × 残り70日 × 0.75（後半は復習が増える）＝ 約225語 → 約285語。必要な時間は 30分 ×（残り640語 ÷ 見込み225語 − 1）を5分単位（上限60）
  const exp=60+Math.round(60/14*70*0.75);
  ok(m&&Number(m[1])===exp&&Number(m[1])<total,'behind: 今のペースでの見通しが出ない・数が違う');
  ok(m&&Number(m[2])===Math.min(60,Math.max(5,Math.round(30*((total-60)/(exp-60)-1)/5)*5)),'behind: 足りない時間が違う');
  ok(!/取り戻せる/.test(txt),'behind: 「取り戻せる」の文言が残っている');
  return 'stop';});
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
console.log(fails.length?'PACE NG\n- '+fails.join('\n- '):'PACE OK');await b.close();process.exit(fails.length?1:0)})();
