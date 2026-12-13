// 週のふりかえり：先週5日・今週3日学習して、分析の「今週のふりかえり」の数字と、新しい週の最初だけ出る「先週のふりかえり」を確かめる
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone SE'],deviceScaleFactor:1,timezoneId:'Asia/Tokyo'});
await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.clock.install({time:new Date('2026-12-09T08:00:00+09:00')});   // 水曜
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';const SHOTS=process.env.PMP_SHOTS;
const open=async()=>{await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');};
const play=async(stop,max=400)=>{for(let i=0;i<max;i++){
  if(await p.locator('text='+stop).count()) return i;
  if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
     else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(1).click();}
     else if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
     if(await p.locator('#bar button:has-text("次へ")').count()) await p.locator('#bar button:has-text("次へ")').click(); else await p.locator('.grades button').nth(1).click();}
  else {await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
  await p.clock.runFor(91000);} return max;};   // habit.js と同じく90秒超の間隔（実際のペースの計算に入れない）
const full=async()=>{await p.click('text=学習を始める');const n=await play('今日の画面に戻る');await p.click('text=今日の画面に戻る');return n;};
const mini=async()=>{await p.click('text=まず5問だけ');const n=await play('今日はここまで');await p.click('text=今日はここまで');return n;};
const nextDay=async()=>{await p.clock.runFor(24*3600e3);await open();};
const at=async iso=>{const now=await p.evaluate(()=>Date.now());await p.clock.runFor(Math.max(0,new Date(iso).getTime()-now));await open();};   // 解いた時間のずれを持ち越さない
const card=()=>p.locator('#last-week').count();
const settings=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));
const overflow=sel=>p.evaluate(s=>{const W=innerWidth;const bad=[];const el=document.querySelector(s);if(!el)return['なし'];
  for(const x of [el,...el.querySelectorAll('*')]){const r=x.getBoundingClientRect();if(r.right>W+0.5||r.left<-0.5)bad.push((x.className||x.tagName)+':'+(x.textContent||'').slice(0,16));}
  if(document.documentElement.scrollWidth>W)bad.push('scrollWidth '+document.documentElement.scrollWidth);return bad;},sel);
const cells=async()=>(await p.locator('#week-review tbody tr').allInnerTexts()).map(t=>t.split(/\t|\n/).map(x=>x.trim()).filter(Boolean));
const num=s=>s==='–'?null:Number(String(s).replace(/[^\d]/g,''));

await open();
ok(await card()===0,'初めて開いた日に先週のふりかえりが出た');
// 先週：水〜日の5日（12/9〜12/13）
let last=0;
const lastDays=[];for(let d=0;d<5;d++){ if(d)await nextDay(); const n=d%2?await mini():await full(); lastDays.push(n); last+=n; ok(await card()===0,`先週の${d+1}日目に先週のふりかえりが出た`); }
console.log('last week answers',last);
// 月曜：新しい週の最初
await nextDay();
ok(await card()===1,'新しい週の最初に先週のふりかえりが出ない');
const lw=await p.locator('#last-week').innerText();console.log('card:',lw.replace(/\n/g,' / '));
ok(lw.includes('5\n学習した日'),'先週の学習した日が5でない');
ok(lw.includes(String(last)),'先週の回答数が合わない');
ok(lw.includes('先週は5日できました'),'先週の日数入りのひとことが出ない');
const y=async s=>(await p.locator(s).first().boundingBox()).y;
ok(await y('text=学習を始める')<await y('#last-week'),'先週のふりかえりが「学習を始める」より上にある');
ok(!(await overflow('#last-week')).length,'先週のふりかえりがはみ出す: '+(await overflow('#last-week')).join(','));
if(SHOTS){await p.evaluate(()=>document.getElementById('last-week').scrollIntoView({block:'center'}));await p.screenshot({path:SHOTS+'/weekly_home.png'});}
await open(); ok(await card()===1,'閉じる前に開き直すと消えた');
await p.click('#last-week >> text=閉じる'); ok(await card()===0,'閉じても消えない');
ok(await p.evaluate(()=>document.activeElement&&document.activeElement.textContent==='今日の学習'),'閉じたあと「今日の学習」の見出しにフォーカスが移らない');
ok((await settings()).weekSeen==='2026-12-14','weekSeen が記録されていない: '+(await settings()).weekSeen);
const st=await settings();ok(Array.isArray(st.fullDays)&&st.fullDays.length>=3&&st.startDay==='2026-12-09','既存の設定の値が変わった: '+JSON.stringify(st));
await open(); ok(await card()===0,'閉じたのに開き直すとまた出た');
// 今週：月・火・（水は休み）・木
let cur=0; cur+=await mini(); ok(await card()===0,'閉じたあと学習後に再び出た');
await nextDay(); cur+=await mini(); await nextDay(); await nextDay(); cur+=await full();
console.log('this week answers',cur);
await p.click('#tab-stats'); await p.waitForSelector('#week-review');
const rows=await cells();console.log('stats:',JSON.stringify(rows));
const note=await p.locator('#week-review .wk-note').innerText();console.log('note:',note);
const R=Object.fromEntries(rows.map(r=>[r[0],[num(r[1]),num(r[2])]]));
// 今日は木曜。先週の列は木曜まで（先週は水・木の2日）で比べる
ok(R['学習した日']&&R['学習した日'][0]===2&&R['学習した日'][1]===3,'学習した日が 先週（木曜まで）2・今週3 でない');
ok(R['回答数']&&R['回答数'][0]===lastDays[0]+lastDays[1]&&R['回答数'][1]===cur,'回答数が実際と合わない');
ok(/同じ曜日までの数/.test(await p.locator('#week-review').innerText()),'先週の列が同じ曜日までだという説明がない');
ok(R['新しく始めた用語']&&R['新しく始めた用語'][0]>0&&R['新しく始めた用語'][0]<=lastDays[0]+lastDays[1]&&R['新しく始めた用語'][1]<=cur,'新しく始めた用語の数がおかしい');
ok(R['復習の正答率']&&R['復習の正答率'].every(x=>x===null||(x>=0&&x<=100))&&R['復習の正答率'][1]!==null,'復習の正答率がおかしい');
ok(/先週の同じ曜日より1日多く続いています/.test(note),'ひとことが想定と違う（先週の木曜までは2日）: '+note);
ok(!(await overflow('#week-review')).length,'今週のふりかえりがはみ出す: '+(await overflow('#week-review')).join(','));
if(SHOTS){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:SHOTS+'/weekly_stats.png'});}
// 次の月曜：また1回だけ出て、「分析で詳しく見る」で分析へ
await p.click('#tab-home'); await at('2026-12-21T08:00:00+09:00');
ok(await card()===1,'次の週の最初に先週のふりかえりが出ない');
await p.click('#last-week >> text=分析で詳しく見る'); await p.waitForSelector('#week-review');
ok((await settings()).weekSeen==='2026-12-21','分析へ進んだのに weekSeen が記録されない');
const na=await p.evaluate(()=>[...document.querySelectorAll('#week-review td.n')].filter(td=>td.textContent==='–').map(td=>td.classList.contains('na')&&getComputedStyle(td).color===getComputedStyle(document.querySelector('#week-review th')).color));
ok(na.length>0&&na.every(Boolean),'記録のない欄（–）が控えめな色になっていない: '+JSON.stringify(na));
await p.click('#tab-home'); ok(await card()===0,'分析から戻るとまた出た');
// 月〜土に学習して日曜は休み → 次の月曜の夜（まだ解いていない）でも続けている日数はつながる
for(let d=0;d<6;d++){ await at(`2026-12-${21+d}T08:00:00+09:00`); await mini(); }   // 12/21（月）〜12/26（土）、12/27（日）は休み
await at('2026-12-28T21:00:00+09:00');   // 12/28（月）21:00、まだ解いていない
const band=await p.locator('.band .streak').innerText();console.log('monday night band:',band.replace(/\n/g,' / '));
ok(/続けている日数\s*6/.test(band)&&!/再開/.test(band),'日曜1日の休みで続けている日数が切れた');
ok(/昨日は休み/.test(band),'「昨日は休み。今日やれば続きます」が出ない');
const lw6=await p.locator('#last-week').innerText().catch(()=>'');ok(lw6.includes('先週は6日できました'),'6日の週のふりかえりが想定と違う: '+lw6);
await p.click('#tab-stats'); await p.waitForSelector('#week-review');
const note2=await p.locator('#week-review .wk-note').innerText();console.log('note monday:',note2);
ok(/先週は同じ曜日までに1日。今週はあと7日あります/.test(note2),'月曜のひとことが想定と違う: '+note2);
await p.click('#tab-home'); await mini();
// 月曜だけ学習した週のあと：数字は出さず、短いひとことだけ
await at('2027-01-04T08:00:00+09:00');
ok(await card()===1,'学習の少なかった週のあとに先週のふりかえりが出ない');
ok(await p.locator('#last-week .wk-nums').count()===0,'学習の少なかった週なのに数字が出ている');
const lw1=await p.locator('#last-week').innerText();console.log('few card:',lw1.replace(/\n/g,' / '));
ok(/先週は少なめでした。\s*今週は5問からで大丈夫です/.test(lw1),'少なかった週のひとことが想定と違う');
if(SHOTS){await p.evaluate(()=>document.getElementById('last-week').scrollIntoView({block:'center'}));await p.screenshot({path:SHOTS+'/weekly_home_few.png'});}
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
console.log(fails.length?'WEEKLY NG\n- '+fails.join('\n- '):'WEEKLY OK');await b.close();process.exit(fails.length?1:0)})();
