const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone SE']});
await c.route('**/ts-fsrs@5.4.2/**',r=>r.fulfill({path:require('path').join(__dirname,'../vendor/ts-fsrs-5.4.2.umd.js'),contentType:'application/javascript'}));
const p=await c.newPage();await p.goto('http://localhost:'+(process.env.PMP_PORT||8766)+'/');await p.waitForSelector('text=今日の学習');
const res=await p.evaluate(()=>{const out={};const W=innerWidth;
 for(const t of TERMS){ const box=h('div',{class:'card'},answerBlock(t,{showTerm:true}), h('div',{class:'opts'}, h('button',{class:'btn opt'},termLabel(t))), h('div',{class:'qhead'},h('div',{class:'left'},h('span',{class:'chip'},'状況から選ぶ'),h('span',{class:'chip g'},`${DOMAIN_JA[t.domain]}・${t.area}`))));
   view.replaceChildren(box);
   for(const el of box.querySelectorAll('*')){ const r=el.getBoundingClientRect(); if(r.right>W-8){ const k=el.className||el.tagName; (out[k] ||= []).push(t.id+':'+(el.textContent||'').slice(0,24)); break; } } }
 return out;});
for(const [k,v] of Object.entries(res)) console.log(k, v.length, v.slice(0,6));
console.log('overflow check done', Object.keys(res).length ? 'NG' : 'OK');
await b.close()})()
