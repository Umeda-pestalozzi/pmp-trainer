// 実際のペースに合わせた1日の上限：遅い人（約35秒）・速い人（約12秒）・記録が少ない人で、上限と設定画面の1行を確かめる
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const NOW='2026-12-13T08:00:00+09:00';
// 直近7日（12/6〜12/12）に、1日 n問を sec 秒間隔で答えた記録を作る。途中に5分の休憩（無視されるはず）を1回入れる
const seed=(sec,n,days=7)=>{const o={};for(let d=1;d<=days;d++){const base=new Date(new Date(NOW).getTime()-d*864e5+12*3600e3);const k=new Date(base.getTime()+9*3600e3).toISOString().slice(0,10);
  const es=[];let t=base.getTime();for(let i=0;i<n;i++){if(i===Math.floor(n/2))t+=300e3;es.push({t:new Date(t).toISOString(),c:'x'+i+':def',k:'def',r:3,cf:3,ms:sec*800,ok:true});t+=sec*1000;}
  o['pmpv1:log:'+k]=JSON.stringify(es);}return o;};
// 8日以上前の記録（直近7日に入らないので使われないはず）
const old=(sec,n)=>{const base=new Date(new Date(NOW).getTime()-20*864e5);const es=[];for(let i=0;i<n;i++)es.push({t:new Date(base.getTime()+i*sec*1000).toISOString(),c:'y'+i+':def',k:'def',r:3,cf:3,ms:1000,ok:true});return {['pmpv1:log:'+new Date(base.getTime()+9*3600e3).toISOString().slice(0,10)]:JSON.stringify(es)};};
(async()=>{const b=await chromium.launch();const errs=[];
const scenario=async(name,store,minutes,expectLine,expectCap)=>{
  const c=await b.newContext({...devices['iPhone 13'],timezoneId:'Asia/Tokyo'});
  await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+String(e)));
  await p.clock.install({time:new Date(NOW)});
  await p.addInitScript(({store,minutes})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.clear();
    for(const[k,v]of Object.entries(store))localStorage.setItem(k,v);
    localStorage.setItem('pmpv1:settings',JSON.stringify({exam:'2027-03-14',examSet:true,minutes,planned:700,newOverride:60}));},{store,minutes});
  await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');
  await p.click('#tab-settings');const line=await p.locator('#pace-line').innerText();console.log(name,'| line:',line);
  ok(line===expectLine,`${name}: 設定の1行が違う（${line}）`);
  await p.click('#tab-home');await p.click('text=学習を始める');
  let n=0;for(;n<300;n++){
    if(await p.locator('text=今日の画面に戻る').count())break;
    if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
      if(await p.locator('#bar button:has-text("次へ")').count())await p.locator('#bar button:has-text("次へ")').click();else await p.locator('.grades button').nth(1).click();}
    else{await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
    await p.clock.runFor(60000);}
  console.log(name,'| answered',n);ok(n===expectCap,`${name}: ${minutes}分設定で${expectCap}問で区切られない(${n})`);
  const full=(await p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:settings')||'{}'))).fullDays||[];
  ok(full.includes('2026-12-13'),`${name}: 上限に届いたのに花丸が付かない`);
  await c.close();};
// 遅い人：35秒 → 10分で 600/35≈17問
await scenario('slow',{...seed(35,15),...old(12,100)},10,'あなたのペース：1問 約35秒（直近7日）→ 1日 約17問',17);
// 速い人：12秒 → 10分で 600/12=50問
await scenario('fast',{...seed(12,15),...old(35,100)},10,'あなたのペース：1問 約12秒（直近7日）→ 1日 約50問',50);
// 記録が少ない（7日×9問 = 56間隔 < 60）→ 20秒のまま：5分で15問
await scenario('few',seed(12,9),5,'まだ記録が少ないので、1問20秒として計算しています',15);
// 記録なし → 20秒のまま：5分で15問
await scenario('none',{},5,'まだ記録が少ないので、1問20秒として計算しています',15);
ok(errs.length===0,'画面のエラー: '+errs.join(' | '));
console.log(fails.length?'PACE NG\n- '+fails.join('\n- '):'PACE OK');await b.close();process.exit(fails.length?1:0)})();
