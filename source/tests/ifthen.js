// つまずいた日の計画（もし〜なら）：決める → 夜9時にまだなら出る → 5問で消える → ボタンで5問 → 予定ファイルに通知2つ
const {chromium,devices}=require('playwright');const fs=require('fs');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone SE'],timezoneId:'Asia/Tokyo',acceptDownloads:true});
await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.clock.install({time:new Date('2026-12-13T08:00:00+09:00')});
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const open=async()=>{await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');};
const settings=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));
const wide=()=>p.evaluate(()=>document.documentElement.scrollWidth);
const answer=async()=>{
  if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
     if(await p.locator('#bar button:has-text("次へ")').count()) await p.locator('#bar button:has-text("次へ")').click(); else await p.locator('.grades button').nth(1).click();}
  else {await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
  await p.clock.runFor(30000);};
await open();
// 1) 計画を決める（時刻・場所＋もし〜なら）
await p.click('.presets button:has-text("夕食のあとに")');
await p.click('#if-when >> xpath=.. >> button:has-text("やる気が出ない")');
await p.click('#if-then >> xpath=.. >> button:has-text("まず5問だけやる")');
ok(await wide()<=375,'計画の画面が横にはみ出す');
const small=await p.evaluate(()=>[...document.querySelectorAll('.ifthen button')].filter(x=>x.getBoundingClientRect().height<44).length);
ok(small===0,'もし〜ならの候補ボタンが44px未満');
await p.click('text=これで決める');
const st=await settings();console.log('saved',JSON.stringify(st.ifThen),st.planTime);
ok(st.ifThen&&st.ifThen.when==='やる気が出ない'&&st.ifThen.then==='まず5問だけやる','もし〜ならが保存されない');
ok(st.planTime==='20:00','時刻が保存されない');
ok(await p.locator('.ifcard').count()===0,'朝8時なのに、もし〜ならが出た');
// 2) 夜9時、まだ1問もやっていない日
await p.clock.runFor(13*3600e3);await open();
const card=p.locator('.ifcard');ok(await card.count()===1,'夜9時・未学習なのに、もし〜ならが出ない');
const txt=await card.innerText();console.log('card:',txt.replace(/\n/g,' / '));
ok(txt.includes('もしやる気が出ないなら、まず5問だけやる。'),'自分で決めた文が出ていない');
ok(await wide()<=375,'今日の画面が横にはみ出す');
const bh=await card.locator('button').evaluate(x=>x.getBoundingClientRect().height);ok(bh>=44,'ボタンが44px未満');
// 3) ボタンで5問のセッション
await card.locator('button').click();let n=0;
for(;n<20;n++){if(await p.locator('text=問できました').count())break;await answer();}
const head=await p.locator('h2:has-text("問できました")').innerText().catch(()=>'');console.log('mini answered',n,head);
ok(n===5&&head.startsWith('5問'),`5問で区切られない(${n})`);
await p.click('text=今日はここまで');await p.waitForSelector('text=今日の学習');
ok(await p.locator('.ifcard').count()===0,'5問答えたあとも、もし〜ならが出る');
await open();ok(await p.locator('.ifcard').count()===0,'開き直すと、もし〜ならがまた出る');
// 4) カレンダーの予定ファイル
await p.click('#tab-settings');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('text=カレンダーに毎日の予定を入れる')]);
const ics=fs.readFileSync(await dl.path(),'utf8');
const alarms=(ics.match(/BEGIN:VALARM/g)||[]).length;const unf=ics.replace(/\r\n /g,'');
console.log('ics alarms',alarms);
ok(alarms===2&&(ics.match(/END:VALARM/g)||[]).length===2,'通知が2つない');
ok(/TRIGGER:PT0M/.test(unf)&&/TRIGGER:PT2H/.test(unf)&&unf.includes('DESCRIPTION:まだなら5問だけ'),'2つ目の通知の中身が違う');
ok(unf.includes('UID:pmp-daily@pmp-trainer')&&/SEQUENCE:\d+/.test(unf),'UID・SEQUENCEがない');
ok(!/[^\r]\n/.test(ics)&&ics.endsWith('\r\n'),'改行がCRLFでない');
ok(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75),'75バイトを超える行がある');
ok(unf.indexOf('END:VALARM')<unf.lastIndexOf('BEGIN:VALARM')&&unf.lastIndexOf('END:VALARM')<unf.indexOf('END:VEVENT'),'通知の入れ子が正しくない');
// 5) 書き出しファイル：あり・なし・壊れた形のどれでも読み込める
const r=await p.evaluate(()=>{const mk=s=>({app:'pmp-trainer',format:1,data:{'pmpv1:cards':'{}','pmpv1:settings':JSON.stringify(s)}});
  const a=checkBackup(mk({exam:'2027-03-01',ifThen:{when:'時間がない',then:'翌朝に5問'}}));const n=checkBackup(mk({exam:'2027-03-01'}));const x=checkBackup(mk({exam:'2027-03-01',ifThen:'壊れた'}));
  return [!a.err&&JSON.parse(a.data['pmpv1:settings']).ifThen.then, !n.err, !x.err&&!('ifThen' in JSON.parse(x.data['pmpv1:settings']))];});
console.log('backup',r);ok(r[0]==='翌朝に5問'&&r[1]&&r[2],'書き出しファイルの読み込み判定が違う');
// 6) もし〜ならを空にすると消える
await p.fill('#if-when','');await p.fill('#if-then','');await p.click('text=これで決める');
ok(!('ifThen' in await settings()),'空にしても、もし〜ならが残る');
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
console.log(fails.length?'IFTHEN NG\n- '+fails.join('\n- '):'IFTHEN OK');await b.close();process.exit(fails.length?1:0)})();
