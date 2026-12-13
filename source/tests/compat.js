// 互換性：過去の版（fixtures/ の各フォルダ）で作った記録が、今の版でそのまま開けて続きから学習できるか
const {chromium,devices}=require('playwright');const fs=require('fs');const path=require('path');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
(async()=>{const b=await chromium.launch();
for(const dir of fs.readdirSync(path.join(__dirname,'fixtures')).filter(d=>fs.statSync(path.join(__dirname,'fixtures',d)).isDirectory())){   // 版ごとのフォルダだけ（aids_sample.json などのファイルは除く）
  const F=path.join(__dirname,'fixtures',dir);const ls=JSON.parse(fs.readFileSync(path.join(F,'localStorage.json'),'utf8'));
  const before=JSON.parse(ls['pmpv1:cards']);const nBefore=Object.keys(before).length;
  const last=Object.keys(ls).filter(k=>k.startsWith('pmpv1:log:')).sort().pop().slice(10);
  const t0=new Date(last+'T09:00:00+09:00');t0.setDate(t0.getDate()+1);
  // 1) 端末にそのまま残っている記録を開く
  {const c=await b.newContext({...devices['iPhone SE'],timezoneId:'Asia/Tokyo'});await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
   const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.clock.install({time:t0});
   await p.goto('http://localhost:'+(process.env.PMP_PORT||8766)+'/');await p.evaluate(o=>{localStorage.clear();for(const[k,v]of Object.entries(o))localStorage.setItem(k,v);},ls);
   await p.reload();await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');
   const total=await p.locator('.band').innerText();ok(/合計\s*\d+/.test(total),`${dir}: 学習した日の合計が出ない`);
   await p.click('text=学習を始める');
   for(let i=0;i<8;i++){ if(await p.locator('text=今日の画面に戻る').count())break;
     if(await p.locator('.flash[data-kind="def-study"]').count()) await p.locator('#bar button:has-text("次へ")').click();
     else if(await p.locator('.flash[data-kind="def-choice"]').count()){const nt=await p.locator('.flash').getAttribute('data-note');await p.evaluate(()=>{const x=[...document.querySelectorAll('#bar button')].find(e=>e.textContent==='選択肢を見る');if(x)x.click();});await p.locator(`.opt[data-id="${nt}"]`).click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(1).click();}
     else if(await p.locator('.opt').count()){await p.locator('.opt').first().click();await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);
       if(await p.locator('#bar button:has-text("次へ")').count()) await p.locator('#bar button:has-text("次へ")').click(); else await p.locator('.grades button').nth(2).click();}
     else {await p.locator('.conf button').nth(2).click();await p.clock.runFor(500);await p.locator('.grades button').nth(2).click();}
     await p.clock.runFor(30000);}
   const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('pmpv1:cards')));
   const lost=Object.keys(before).filter(k=>!after[k]);ok(lost.length===0,`${dir}: 既存のカードが消えた ${lost.slice(0,3)}`);
   const revBefore=Object.values(before).filter(r=>r.kind==='rev').length;
   console.log(dir,'local: cards',nBefore,'->',Object.keys(after).length,'rev kept',Object.values(after).filter(r=>r.kind==='rev').length,'/',revBefore);
   ok(errs.length===0,`${dir}: 画面のエラー ${errs.join(' | ')}`);await c.close();}
  // 2) 書き出したファイルを、空の端末で読み込む
  {const c=await b.newContext({...devices['iPhone SE'],timezoneId:'Asia/Tokyo'});await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
   const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.clock.install({time:t0});
   await p.goto('http://localhost:'+(process.env.PMP_PORT||8766)+'/');await p.clock.runFor(1500);await p.click('#tab-settings');
   await p.setInputFiles('input[type=file]',path.join(F,'backup.json'));await p.waitForSelector('text=置き換えて読み込む');
   await p.click('text=置き換えて読み込む');await p.waitForSelector('text=今日の学習');
   const n=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('pmpv1:cards')||'{}')).length);
   console.log(dir,'import: cards',n);ok(n===nBefore,`${dir}: 読み込んだカード数が違う ${n}/${nBefore}`);
   ok(errs.length===0,`${dir}: 読み込みでエラー ${errs.join(' | ')}`);await c.close();}
}
console.log(fails.length?'COMPAT NG\n- '+fails.join('\n- '):'COMPAT OK');await b.close();process.exit(fails.length?1:0)})();
