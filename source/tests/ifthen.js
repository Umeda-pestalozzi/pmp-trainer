// つまずいた日の計画（もし〜なら）：決める → 予定の2時間後にまだなら出る（画面の上の方） → ボタンで5問 → 5問で消える → 予定ファイルの2つ目の通知（夜11時以降は入れない）
const {chromium,devices}=require('playwright');const fs=require('fs');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone SE'],timezoneId:'Asia/Tokyo',acceptDownloads:true});
await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const p=await c.newPage();await p.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{get:()=>true});});const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.clock.install({time:new Date('2026-12-13T08:00:00+09:00')});
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const open=async()=>{await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');};
const settings=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'));
const wide=()=>p.evaluate(()=>document.documentElement.scrollWidth);
const answer=async()=>{
  if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
     else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(1).click();}
     else if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
     if(await p.locator('#bar button:has-text("次へ")').count()) await p.locator('#bar button:has-text("次へ")').click(); else await p.locator('.grades button').nth(1).click();}
  else {await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
  await p.clock.runFor(30000);};
await open();   // ホーム画面のアプリとして開き、試験日は決めてある人
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('pmpv1:settings')||'{}');s.exam='2027-03-14';s.examSet=true;localStorage.setItem('pmpv1:settings',JSON.stringify(s));});await open();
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
// 2) 予定は20:00。21:00はまだ出さず、2時間後の22:00を過ぎてまだなら出す
await p.clock.runFor(13*3600e3);await open();ok(await p.locator('.ifcard').count()===0,'予定の2時間後より前なのに、もし〜ならが出た');
await p.clock.runFor(70*60e3);await open();
const card=p.locator('.ifcard');ok(await card.count()===1,'予定の2時間後・未学習なのに、もし〜ならが出ない');
const txt=await card.innerText();console.log('card:',txt.replace(/\n/g,' / '));
ok(txt.includes('もしやる気が出ないなら、まず5問だけやる。'),'自分で決めた文が出ていない');
ok(!txt.includes('今夜できるなら'),'翌朝の計画でないのに「今夜できるなら」が出た');
ok(await card.locator('button').innerText()==='まず5問だけ','ボタンの名前が「まず5問だけ」でない');
ok(await p.locator('button:has-text("まず5問だけ")').count()===1,'「まず5問だけ」のボタンが2つある');
ok(await p.evaluate(()=>{const c=document.querySelector('.ifcard'),g=document.querySelector('#today-sum');return !!(c.compareDocumentPosition(g)&Node.DOCUMENT_POSITION_FOLLOWING);}),'もし〜ならが数字の上にない');
for(const [w,hgt] of [[320,568],[375,667]]){await p.setViewportSize({width:w,height:hgt});await p.evaluate(()=>window.scrollTo(0,0));
  const top=await card.locator('button').evaluate(x=>x.getBoundingClientRect().top);console.log(`button top at ${w}x${hgt}:`,Math.round(top));
  ok(top<hgt-60,`${w}x${hgt}でスクロールしないとボタンが見えない(${Math.round(top)})`);ok(await wide()<=w,`${w}幅で今日の画面が横にはみ出す`);}
await p.setViewportSize({width:320,height:568});
const bh=await card.locator('button').evaluate(x=>x.getBoundingClientRect().height);ok(bh>=44,'ボタンが44px未満');
// 3) ボタンで5問のセッション
await card.locator('button').click();let n=0;
for(;n<20;n++){if(await p.locator('text=問できました').count())break;await answer();}
const head=await p.locator('h2:has-text("問できました")').innerText().catch(()=>'');console.log('mini answered',n,head);
ok(n===5&&head.startsWith('5問'),`5問で区切られない(${n})`);
await p.click('text=今日はここまで');await p.waitForSelector('text=今日の学習');
ok(await p.locator('.ifcard').count()===0,'5問答えたあとも、もし〜ならが出る');
await open();ok(await p.locator('.ifcard').count()===0,'開き直すと、もし〜ならがまた出る');
// 4) カレンダーの予定ファイル（20:00の予定なら22:00に2つ目）
await p.click('#tab-settings');
const getIcs=async()=>{const [dl]=await Promise.all([p.waitForEvent('download'),p.click('text=カレンダーに毎日の予定を入れる')]);return fs.readFileSync(await dl.path(),'utf8');};
ok(/済ませた日にも鳴ります/.test(await p.locator('#view').innerText()),'2つ目の通知が済んだ日にも鳴ることの説明がない');
const ics=await getIcs();
const alarms=(ics.match(/BEGIN:VALARM/g)||[]).length;const unf=ics.replace(/\r\n /g,'');
console.log('ics alarms',alarms);
ok(alarms===2&&(ics.match(/END:VALARM/g)||[]).length===2,'通知が2つない');
ok(/TRIGGER:PT0M/.test(unf)&&/TRIGGER:PT2H/.test(unf)&&unf.includes('DESCRIPTION:まだなら5問だけ'),'2つ目の通知の中身が違う');
ok(unf.includes('UID:pmp-daily@pmp-trainer')&&/SEQUENCE:\d+/.test(unf),'UID・SEQUENCEがない');
ok(!/[^\r]\n/.test(ics)&&ics.endsWith('\r\n'),'改行がCRLFでない');
ok(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75),'75バイトを超える行がある');
ok(unf.indexOf('END:VALARM')<unf.lastIndexOf('BEGIN:VALARM')&&unf.lastIndexOf('END:VALARM')<unf.indexOf('END:VEVENT'),'通知の入れ子が正しくない');
// 夜11時以降になる2つ目の通知は入れない（22:30の予定）
await p.click('.presets button:has-text("寝る前、布団に入る前に")');await p.click('text=これで決める');
const ics2=await getIcs();const a2=(ics2.match(/BEGIN:VALARM/g)||[]).length;console.log('ics alarms (22:30)',a2);
ok(a2===1&&!ics2.includes('PT2H'),'夜11時以降の2つ目の通知が入っている');
ok(!/済ませた日にも鳴ります/.test(await p.locator('#view').innerText()),'2つ目の通知がないのに説明が残っている');
// 朝の予定・翌朝の計画：翌日9:00はまだ出さず、9:30を過ぎたら出す。「今夜できるなら」を添える
await p.click('.presets button:has-text("朝の通勤電車で")');await p.click('#if-then >> xpath=.. >> button:has-text("翌朝に5問")');await p.click('text=これで決める');
await p.clock.runFor(Date.parse('2026-12-14T09:00:00+09:00')-await p.evaluate(()=>Date.now()));await open();
ok(await p.locator('.ifcard').count()===0,'朝の予定の2時間後より前なのに出た');
await p.clock.runFor(45*60e3);await open();
const t3=await p.locator('.ifcard').innerText().catch(()=>'');console.log('morning card:',t3.replace(/\n/g,' / '));
ok(t3.includes('もしやる気が出ないなら、翌朝に5問。')&&!t3.includes('今夜できるなら'),'朝の予定の2時間後に出ない、または朝なのに「今夜できるなら」が出た');
await p.clock.runFor(Date.parse('2026-12-14T18:30:00+09:00')-await p.evaluate(()=>Date.now()));await open();
const t4=await p.locator('.ifcard').innerText().catch(()=>'');
ok(t4.includes('もしやる気が出ないなら、翌朝に5問。今夜できるなら、5問だけでも。'),'夕方に翌朝の計画の添え書きがない');
await p.click('#tab-settings');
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
