const {chromium,devices}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],timezoneId:'Asia/Tokyo',acceptDownloads:true});
await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const ext=[];c.on('request',r=>{const u=r.url();if(!u.startsWith('http://localhost')&&!u.includes('fonts.googleapis'))ext.push(u)});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
await p.goto(U);await p.waitForSelector('text=今日の学習',{timeout:8000});
console.log('banner:',await p.locator('#banner').innerText());
await p.screenshot({path:'/tmp/w_home.png'});
await p.click('text=学習を始める');
for(let i=0;i<8;i++){
  if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
     else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.locator('.conf button').nth(2).click();await p.locator('.grades button').nth(1).click();}
  else { if(await p.locator('.conf button').count()) await p.locator('.conf button').nth(2).click(); await p.locator('.grades button').nth(2).click(); }
  await p.waitForTimeout(100);}
const n1=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('pmpv1:cards')||'{}')).length);console.log('cards saved',n1);
// SW + offline reload
await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(500);
console.log('sw controlled',await p.evaluate(()=>!!navigator.serviceWorker.controller));
await c.setOffline(true);await p.reload();await p.waitForSelector('text=今日の学習',{timeout:8000});console.log('offline load ok');await c.setOffline(false);
// export
await p.click('#tab-settings');await p.screenshot({path:'/tmp/pmp'+(process.env.PMP_PORT||8766)+'_set.png',fullPage:true});
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('text=記録を書き出す')]);
const f='/tmp/pmp'+(process.env.PMP_PORT||8766)+'_backup.json';await dl.saveAs(f);console.log('export name',dl.suggestedFilename());
const o=JSON.parse(fs.readFileSync(f,'utf8'));console.log('export keys',Object.keys(o.data));
// wipe, import
await p.evaluate(()=>localStorage.clear());await p.reload();await p.click('#tab-settings');
await p.setInputFiles('input[type=file]',f);await p.waitForSelector('text=置き換えて読み込む');
console.log('confirm:',(await p.locator('.banner').last().innerText()).slice(0,80));
await p.click('text=置き換えて読み込む');await p.waitForSelector('text=今日の学習');
console.log('cards after import',await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('pmpv1:cards')||'{}')).length));
// bad file
await p.click('#tab-settings');fs.writeFileSync('/tmp/pmp'+(process.env.PMP_PORT||8766)+'_bad.json','{"x":1}');await p.setInputFiles('input[type=file]','/tmp/pmp'+(process.env.PMP_PORT||8766)+'_bad.json');await p.waitForTimeout(300);
console.log('bad:',await p.locator('.banner.err').innerText());
console.log('external',ext);console.log('errors',errs);await b.close()})()
