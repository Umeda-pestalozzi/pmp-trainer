// 数日間の使い方を再現：毎日やる → 3日休む → 休み明け → 時間上限で区切り。スタンプ・日数・文言を確かめる
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],timezoneId:'Asia/Tokyo'});
await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.clock.install({time:new Date('2026-12-13T08:00:00+09:00')});
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const open=async()=>{await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');};
const play=async(max=400)=>{for(let i=0;i<max;i++){
  if(await p.locator('text=今日の画面に戻る').count()) return i;
  if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
     else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(1).click();}
     else if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
     if(await p.locator('#bar button:has-text("次へ")').count()) await p.locator('#bar button:has-text("次へ")').click(); else await p.locator('.grades button').nth(1).click();}
  else {await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
  await p.clock.runFor(91000);} return max;};   // 答えの間隔を90秒超にして、実際のペース（tests/pace.js）の計算に入れない＝1問20秒のまま
const settings=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));
await open();
for(let d=0;d<4;d++){
  await p.click('text=学習を始める'); const n=await play();
  const full=(await settings()).fullDays||[];
  console.log('day',d,'answered',n,'| fullDays',full.length);
  ok(n>=5,`day${d}: 5問以上解けていない(${n})`); ok(full.length===d+1,`day${d}: 花丸が付いていない`);
  await p.clock.runFor(24*3600e3); await open();
}
const band=await p.locator('.band .streak').innerText();console.log('band:',band.replace(/\n/g,' / '));
ok(/続けている日数\s*4/.test(band),'4日続けたのに続けている日数が4でない');
await p.clock.runFor(3*24*3600e3); await open();
const band2=await p.locator('.band .streak').innerText();console.log('after gap:',band2.replace(/\n/g,' / '));
ok(/再開/.test(band2)&&/合計\s*4/.test(band2),'休み明けの表示が想定と違う');
const cb=await p.locator('text=おかえりなさい').count();const sum=p.locator('#today-sum');ok(await sum.count()===1,'休み明けの日に今日の1行のまとめがない');
const sumTxt=await sum.innerText();const nw=await sum.getAttribute('data-new');const shownNew=Number((sumTxt.match(/新しい用語\s*(\d+)/)||[0,0])[1]);
console.log('summary:',sumTxt.replace(/\n/g,' '));ok(shownNew===Number(nw),'1行のまとめの新しい用語の数が表示と合わない');
console.log('comeback card',cb,'new terms',nw);ok(cb===1,'休み明けの案内が出ない');ok(Number(nw)<=3,'休み明けの新しい用語が3語を超える');
await p.click('text=学習を始める'); const n=await play(); console.log('comeback day answered',n);
ok(n<=90,'30分の上限(90問)を超えた');
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('pmpv1:settings')||'{}');s.minutes=5;s.newOverride=30;localStorage.setItem('pmpv1:settings',JSON.stringify(s));});
await p.clock.runFor(24*3600e3); await open();
await p.click('text=学習を始める'); const m=await play(); console.log('capped day answered',m);
ok(m===15,`5分設定で15問で区切られない(${m})`);
await p.click('text=今日の画面に戻る');
const cards=await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('pmpv1:cards')||'{}')));
ok(cards.every(r=>r.kind!=='rev'),'新しく逆方向カードが作られた');
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
console.log(fails.length?'HABIT NG\n- '+fails.join('\n- '):'HABIT OK');await b.close();process.exit(fails.length?1:0)})();
