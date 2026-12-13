// 解説の見せ方（実データで確かめる）：一言 → 図 → たとえ → 説明 → 違い → 試験での要点 → くわしく（具体例・式）→ メモ
// ・EVMの棒（PVは黄）・順序の流れ（タックマン・コッター）・式のチップ（チャネル数）・違いの一覧（スコープ・クリープ、相手側にだけある違いも）
// ・覚える画面：まだ習っていない相手は「あとで比べる語」に名前だけ
// ・4択の不正解：判定のすぐ下に選んだ語との違い、正解の選択肢の伏せ字を外す、説明は重ねない、違いの一覧で選んだ語を強調
// ・状況から選ぶの不正解：選んだ語の欄を判定のすぐ下に、違いの一覧ではその行を省く
// ・思い出す式：まず一言の案内、めくったあとの小見出しと採点の目安／慣れた語の正解は短く（図・たとえ・違いは「くわしく」に）
// ・答える前に出さない・略語を重ねない・項目のない語は今までどおり・320/375/390幅ではみ出さない・押す所44px・SE初代で図が最初の画面に入る
const {chromium,devices}=require('playwright');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const U='http://localhost:'+(process.env.PMP_PORT||8766)+'/';
const T0=new Date('2026-12-13T10:00:00+09:00');
(async()=>{const b=await chromium.launch();
const mk=async({W=390,H=664}={})=>{
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:W,height:H},deviceScaleFactor:1,timezoneId:'Asia/Tokyo',reducedMotion:'reduce'});
  await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  await c.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true}));
  const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.clock.install({time:T0});await p.goto(U);await p.clock.runFor(1500);await p.waitForSelector('text=今日の学習');
  await p.evaluate(()=>{document.body.classList.add('in-session');sess={startTotal:20,done:3,day:dayKey(),extra:false,mini:false};
    const rv=(id,kind,stab)=>{const r=makeRec(id,kind);r.fsrs={...r.fsrs,state:2,stability:stab,difficulty:5,reps:3,due:new Date().toISOString(),last_review:new Date(Date.now()-5*864e5).toISOString()};return r;};
    window.__learn=ids=>{S.cards={};for(const id of ids){const r=rv(id,'def',3);S.cards[r.id]=r;}};
    window.__card={study:id=>renderCard(makeRec(id,'def'),{isNew:true}),choice:(id,st=3)=>renderCard(rv(id,'def',st),{}),recall:(id,st=30)=>renderCard(rv(id,'def',st),{}),rev:id=>renderCard(rv(id,'rev',30),{}),sit:id=>renderCard(rv(id,'sit',30),{})};});
  return {c,p,errs};};
const show=(p,k,id,st)=>p.evaluate(([k,id,st])=>window.__card[k](id,st),[k,id,st]);
const learn=(p,ids)=>p.evaluate(ids=>window.__learn(ids),ids);
const order=p=>p.evaluate(()=>{const a=document.querySelector('.flash .ans');if(!a)return null;const kids=[...a.querySelectorAll(':scope > *')];
  const at=sel=>kids.findIndex(x=>x.matches(sel));return {gist:at('.aid-gist'),fig:at('.aid-fig'),ana:at('.aid-ana'),def:at('.aid-def'),diff:at('.aid-diff'),point:at('.point'),more:at('details.more'),memo:at('details.memo')};});
const inc=(o,...ks)=>ks.every((k,i)=>i===0||(o[ks[i-1]]>=0&&o[k]>o[ks[i-1]]));
const leaks=(p,id)=>p.evaluate(id=>{const t=BY_ID[id];const f=document.querySelector('.flash');const txt=f.innerText;
  const out=[];if(f.querySelector('.ans,.aid,.aid-fig,.evm,.steps,.df,.pick-diff'))out.push('解説の部品');
  for(const [k,v] of [['gist',t.gist],['analogy',t.analogy]])if(v&&txt.includes(v)){const sh=f.querySelector('.sheet:not(.lift)');if(!(k==='gist'&&sh&&sh.textContent.includes(v)))out.push(k);}
  for(const c of t.confusable||[]){const d=diffOf(t,c);if(d&&txt.includes(d))out.push('diff');}return out;},id);
const showOpts=async p=>{await p.locator('#bar button:has-text("選択肢を見る")').click();await p.clock.runFor(300);};
const confirm=async(p,n=1)=>{await p.clock.runFor(500);await p.locator('.conf button').nth(n).click();await p.clock.runFor(300);};

// 1) 覚える画面：並び・図・違い・要点は開いて・くわしくは具体例と式だけ
{const {c,p,errs}=await mk();
  await learn(p,['ev','ac','bac']);await show(p,'study','pv');let o=await order(p);console.log('pv study order',JSON.stringify(o));
  ok(o&&inc(o,'gist','fig','ana','def','diff','point','more','memo'),'覚える画面の並びが 一言→図→たとえ→説明→違い→要点→くわしく→メモ でない: '+JSON.stringify(o));
  ok((await p.locator('.flash').innerText()).includes(await p.evaluate(()=>BY_ID.pv.definition)),'覚える画面に説明が見えていない');
  ok(await p.locator('.flash .aid-def .lab').innerText()==='説明','説明の見出しが「説明」でない');
  const gs=await p.locator('.aid-gist p').evaluate(e=>({fs:parseFloat(getComputedStyle(e).fontSize),fw:getComputedStyle(e).fontWeight}));ok(gs.fs>=20&&Number(gs.fw)>=700,'一言が大きく太くない '+JSON.stringify(gs));
  const evm=await p.evaluate(()=>({rows:[...document.querySelectorAll('.evm-r')].map(r=>r.dataset.row),hi:[...document.querySelectorAll('.evm-r.hi')].map(r=>r.dataset.row),
    bg:getComputedStyle(document.querySelector('.evm-r.hi .evm-b')).backgroundColor,other:getComputedStyle(document.querySelector('.evm-r:not(.hi) .evm-b')).backgroundColor,
    w:Object.fromEntries([...document.querySelectorAll('.evm-r')].map(r=>[r.dataset.row,r.querySelector('.evm-b').getBoundingClientRect().width]))}));
  console.log('pv evm',JSON.stringify(evm));
  ok(['BAC','PV','EV','AC'].every(k=>evm.rows.includes(k)),'pv にEVMの棒（BAC・PV・EV・AC）がない');
  ok(evm.hi.join()==='PV'&&evm.bg==='rgb(255, 201, 6)'&&evm.other!==evm.bg,'pv の棒が黄色で目立っていない');
  ok(Math.abs(evm.w.PV/evm.w.BAC-0.8)<0.02&&Math.abs(evm.w.EV/evm.w.BAC-0.6)<0.02,'棒の長さが例の値に比例していない');
  ok(await p.locator('.ans > .point').isVisible()&&await p.locator('details.more .point').count()===0,'試験での要点が開いて出ていない');
  const more=await p.evaluate(()=>{const d=document.querySelector('details.more');return d?{open:d.open,sum:d.querySelector('summary').innerText,bad:d.querySelectorAll('.point,.aid-fig,.aid-ana,.aid-diff,.aid-def').length}:null;});
  ok(more&&!more.open&&/^くわしく（具体例）$/.test(more.sum)&&more.bad===0,'くわしくの中身が具体例（と式）だけでない・開いている '+JSON.stringify(more));
  await p.locator('details.more summary').click();ok(await p.locator('details.more ul').isVisible(),'くわしくを押しても開かない');
  // 8) まだ習っていない相手は名前だけ
  await learn(p,['ev']);await show(p,'study','pv');
  const st8=await p.evaluate(()=>({rows:[...document.querySelectorAll('.df li:not(.df-me)')].map(x=>x.dataset.id),later:(document.querySelector('.df-later')||{}).innerText||''}));
  console.log('pv study (EVだけ習った)',JSON.stringify(st8));
  ok(st8.rows.join()==='ev'&&/あとで比べる語/.test(st8.later)&&/AC/.test(st8.later)&&/BAC/.test(st8.later),'覚える画面で未習の相手が名前だけにならない');
  ok(!(await p.locator('.flash').innerText()).includes(await p.evaluate(()=>BY_ID.pv.diff.ac)),'未習の相手との違いの文が出ている');
  await learn(p,[]);await show(p,'study','pv');ok(await p.locator('.aid-diff').count()===0&&await p.locator('.df-later').count()===1,'相手をどれも習っていないのに違いの一覧が出る');
  // 10) 相手の側にだけある違い
  const rev10=await p.evaluate(()=>{const save=BY_ID.pv.diff.ev;delete BY_ID.pv.diff.ev;window.__learn(['ev']);window.__card.study('pv');
    const li=document.querySelector('.df li[data-id="ev"] p');const r={txt:li?li.textContent:null,want:BY_ID.ev.diff.pv};BY_ID.pv.diff.ev=save;return r;});
  ok(rev10.txt&&rev10.txt===rev10.want,'相手側にだけある違いが出ない '+JSON.stringify(rev10));
  // CV：比べる2本・差・式
  await show(p,'study','cv');const cv=await p.evaluate(()=>({op:[...document.querySelectorAll('.evm-r.op')].map(r=>r.dataset.row),gap:!!document.querySelector('.evm-r[data-row="AC"] .evm-g.hi'),cap:document.querySelector('.evm-calc').innerText}));
  ok(cv.op.sort().join()==='AC,EV'&&cv.gap&&/CV = EV − AC/.test(cv.cap)&&/−150/.test(cv.cap),'CV の図に比べる相手・差・式がない '+JSON.stringify(cv));
  await show(p,'study','eac_cpi_spi');ok(/CPI 0\.8＝600÷750、SPI 0\.75＝600÷800/.test(await p.locator('.evm-calc').innerText()),'EAC（CPIとSPI）の図注に指数の出し方がない');
  // 順序：タックマン・コッター
  await show(p,'study','tuckman');const st=await p.locator('.steps li').allInnerTexts();console.log('tuckman steps',st.map(x=>x.replace(/\n/g,' ')).join(' | '));
  ok(st.length===5&&/^1\s*成立期/.test(st[0])&&/^5\s*解散期/.test(st[4]),'タックマンの段階の流れが出ない');
  await show(p,'study','kotter');ok(await p.locator('.steps li').count()===8,'コッターの8段階の流れが出ない');
  // 式：チャネル数
  await show(p,'study','communication_channels');const fx=await p.evaluate(()=>({s:[...document.querySelectorAll('.fx-line .fx-s')].map(x=>x.textContent),k:[...document.querySelectorAll('.fx-key dt')].map(x=>x.textContent),l:[...document.querySelectorAll('.fx-key dd')].map(x=>x.textContent),line:document.querySelector('.fx-line').textContent,nw:document.querySelectorAll('.fx-line .nw').length}));
  console.log('channels formula',JSON.stringify(fx));
  ok(fx.s.join()==='n,n'&&fx.k.join()==='n'&&fx.l.length===1&&fx.line==='チャネル数 = n(n − 1) ÷ 2'&&fx.nw===1,'チャネル数の式が記号のチップ・意味・括弧のまとまりで出ない');
  ok(await p.locator('.fx-key').evaluate(k=>k.getBoundingClientRect().top>=document.querySelector('.fx-line').getBoundingClientRect().bottom-1),'記号の意味が式の下にない');
  ok(await p.locator('.ans .formula').count()===0,'式が図と別にもう一度出ている');
  // 違い：スコープ・クリープ
  await learn(p,['gold_plating','change_request']);await show(p,'study','scope_creep');
  const df=await p.evaluate(()=>[...document.querySelectorAll('.df li')].map(li=>li.innerText.replace(/\n/g,' ')));console.log('scope_creep diff',JSON.stringify(df));
  ok(df.length===3&&/スコープ・クリープ/.test(df[0])&&await p.locator('.df .df-me').count()===1&&/ゴールド・プレーティング/.test(df.join())&&/変更要求/.test(df.join()),'スコープ・クリープの違いの一覧が想定と違う');
  ok(await p.locator('.df .nm').first().evaluate(e=>getComputedStyle(e).borderTopStyle==='none'||parseFloat(getComputedStyle(e).borderTopWidth)===0),'違い一覧の語がボタンのような枠になっている');
  // 項目のない語：今までどおり（説明・要点・具体例・混同に注意・メモ）、畳まない
  await p.evaluate(()=>{const t={...BY_ID.risk_register,id:'plain_copy',gist:null,analogy:null,diff:null,steps:null,parts:null};delete t._own;BY_ID.plain_copy=t;});
  await show(p,'study','plain_copy');const plain=await p.evaluate(()=>{const a=document.querySelector('.flash .ans');return {aids:a.classList.contains('aids'),more:!!a.querySelector('details.more'),aid:a.querySelectorAll('.aid,.aid-fig').length,
    labs:[...a.querySelectorAll('.lab')].map(x=>x.textContent),txt:a.innerText,point:a.querySelector('.point').getBoundingClientRect().height>0};});
  console.log('plain labels',plain.labs.join(','));
  ok(!plain.aids&&!plain.more&&plain.aid===0&&plain.point,'項目のない語が今までどおりに出ない');
  ok(plain.labs.join()==='説明,試験での要点,具体例,混同に注意','項目のない語の見出しが違う: '+plain.labs.join());
  ok(!/undefined|null|NaN/.test(plain.txt),'項目のない語に undefined などが出る');
  // 壊れた項目は無視する
  await p.evaluate(()=>{BY_ID.plain_copy={...BY_ID.plain_copy,steps:'abc',parts:{sym:'x'},diff:{risk_register:'',raci:42}};});
  await show(p,'study','plain_copy');ok(await p.locator('.flash .ans.aids').count()===0&&await p.locator('.steps,.fx').count()===0,'形の違う steps/parts/diff を無視しない');
  // 略語を重ねない
  const ab=await p.evaluate(()=>{const bad=TERMS.filter(t=>t.abbr&&termLabel(t).split(t.abbr).length-1>Math.max(1,t.ja.split(t.abbr).length-1)).map(t=>termLabel(t));
    const t=TERMS.find(t=>t.abbr&&t.ja.includes(t.abbr));window.__card.study(t.id);return {bad,ja:t.ja,shown:document.querySelector('.flash .term').textContent};});
  console.log('abbr inside name:',ab.ja,'->',ab.shown,'| doubled',ab.bad.length);
  ok(ab.bad.length===0&&ab.shown===ab.ja,'略語が二重に出る: '+ab.bad.slice(0,3).join(' / ')+' '+ab.shown);
  // メモ
  await p.evaluate(()=>{S.memos.pv='前の案件の月次報告';});await show(p,'study','pv');
  ok(await p.locator('details.memo').evaluate(d=>d.open&&!d.closest('details.more'))&&await p.locator('#memo-pv').inputValue()==='前の案件の月次報告','メモが独立して開いた状態で出ない');
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 2) 答える前に出さない・答えたあとの並び（4択・思い出す式・用語を思い出す・状況から選ぶ）
{const {c,p,errs}=await mk();
  for(const id of ['pv','scope_creep','tuckman','communication_channels']){
    await show(p,'choice',id);let l=await leaks(p,id);ok(l.length===0,`${id} 4択（選択肢の前）に答えが出ている: ${l}`);
    await showOpts(p);l=await leaks(p,id);ok(l.length===0,`${id} 4択（選択肢）に答えが出ている: ${l}`);
    await p.locator(`.opt[data-id="${id}"]`).click();l=await leaks(p,id);ok(l.length===0,`${id} 4択（自信）に答えが出ている: ${l}`);
    await confirm(p,2);
    const o=await order(p);ok(o&&o.gist>=0&&o.def===-1&&inc(o,'gist','point'),`${id} 4択の答えの並びが違う（説明は選択肢にあるので重ねない） ${JSON.stringify(o)}`);
    const rt=await p.evaluate(id=>({tx:document.querySelector('.opt.right .tx').firstChild.nodeValue,def:BY_ID[id].definition}),id);ok(rt.tx===rt.def,`${id} 答えたあと正解の選択肢の伏せ字が外れない`);
    await show(p,'recall',id);l=await leaks(p,id);ok(l.length===0,`${id} 思い出す式（答える前）に答えが出ている: ${l}`);
    ok(/まず一言、次に定義の要点/.test(await p.locator('.flash .hint').first().innerText()),`${id} 思い出す式の案内が「まず一言、次に定義の要点」でない`);
    const sh=await p.evaluate(()=>{const g=document.querySelector('.sheet .ink.gist');return g?{hid:g.getAttribute('aria-hidden'),lift:document.querySelector('.sheet').classList.contains('lift'),labs:[...document.querySelectorAll('.sheet .sh-lab')].map(x=>x.textContent).join()}:null;});
    ok(sh&&sh.hid==='true'&&!sh.lift&&sh.labs==='一言,説明',`${id} 思い出す式で一言が赤シートの下にない・小見出しがない ${JSON.stringify(sh)}`);
    await confirm(p,1);
    const after=await p.evaluate(id=>{const t=BY_ID[id];return {lift:document.querySelector('.sheet').classList.contains('lift'),gists:document.querySelector('.flash').innerText.split(t.gist).length-1,bar:document.getElementById('bar').innerText};},id);
    ok(after.lift&&after.gists===1&&/一言だけ＝ギリギリ／定義の要点まで＝思い出せた/.test(after.bar),`${id} 思い出す式でめくったあとが違う ${JSON.stringify({...after,bar:after.bar.slice(0,40)})}`);
    await show(p,'rev',id);l=await leaks(p,id);ok(l.length===0,`${id} 用語を思い出す（答える前）に答えが出ている: ${l}`);
    await show(p,'sit',id);l=await leaks(p,id);ok(l.length===0,`${id} 状況から選ぶ（答える前）に答えが出ている: ${l}`);
    await p.locator(`.opt`).first().click();l=await leaks(p,id);ok(l.length===0,`${id} 状況から選ぶ（自信）に答えが出ている: ${l}`);
    await confirm(p,1);const so=await order(p);ok(so&&inc(so,'gist','def'),`${id} 状況から選ぶの答えに一言・説明がない ${JSON.stringify(so)}`);
  }
  // 2) 4択の不正解：選んだ語との違いが判定のすぐ下に、違いの一覧ではその行を強調
  let got=null;
  for(let i=0;i<12&&!got;i++){await show(p,'choice','pv');await showOpts(p);
    const w=await p.evaluate(()=>[...document.querySelectorAll('.opt')].map(o=>o.dataset.id).find(id=>id!=='pv'&&BY_ID.pv.confusable.includes(id)&&diffOf(BY_ID.pv,id)));if(w)got=w;}
  console.log('4択で選ぶ誤答',got);ok(!!got,'4択に pv の似ている語が出ない');
  if(got){await p.locator(`.opt[data-id="${got}"]`).click();await confirm(p,2);
    const r=await p.evaluate(w=>{const pd=document.querySelector('.vline .pick-diff');const vl=document.querySelector('.vline');const opts=document.querySelector('.opts');
      const a=document.querySelector('.flash .ans');const kids=[...a.children];
      return {pd:pd?pd.innerText:null,beforeOpts:!!(vl&&opts&&(vl.compareDocumentPosition(opts)&Node.DOCUMENT_POSITION_FOLLOWING)),want:diffOf(BY_ID.pv,w),
        first:kids.filter(x=>!x.matches('.en')).slice(0,2).map(x=>x.className),def:!!a.querySelector('.aid-def'),picked:!!a.querySelector(`.df li.picked[data-id="${w}"]`),
        contrast:[...document.querySelectorAll('.contrast b')].map(x=>x.textContent),chips:[...a.querySelectorAll('.confs .chip')].map(x=>x.textContent)};},got);
    console.log('4択 不正解',JSON.stringify(r));
    ok(r.pd&&r.pd.includes(r.want)&&r.beforeOpts,'4択の不正解で、判定のすぐ下に選んだ語との違いが出ない');
    ok(/aid-gist/.test(r.first[0])&&/aid-fig/.test(r.first[1])&&!r.def,'4択の不正解で、違いの次が一言と図になっていない／説明が重なる '+r.first);
    ok(r.picked,'違いの一覧で選んだ語の行が強調されない');
    ok(r.contrast.every(x=>!r.chips.includes(x)),'「似ている用語」と下のチップで同じ語が重なる');
    ok(await p.locator('.ans details.more .aid-fig').count()===0,'不正解なのに図が畳まれている');}
  // 3) 状況から選ぶの不正解：選んだ語の欄が判定のすぐ下、違いの一覧からその行を省く
  await show(p,'sit','pv');await p.locator('.opt:has-text("出来高")').click();await confirm(p,1);
  const s3=await p.evaluate(()=>{const v=document.querySelector('.verdict');const n=v.nextElementSibling;return {next:n&&n.className,txt:n&&n.innerText,want:diffOf(BY_ID.pv,'ev'),row:!!document.querySelector('.df li[data-id="ev"]')};});
  console.log('状況 不正解',JSON.stringify({...s3,txt:(s3.txt||'').slice(0,40)}));
  ok(s3.next==='pick-diff'&&/選んだ「出来高（EV）」は/.test(s3.txt)&&s3.txt.includes(s3.want)&&!s3.row,'状況から選ぶの不正解で、選んだ語の欄が判定のすぐ下にない／一覧と重なる');
  // 9) 慣れた語は短く：思い出す式（安定度30日）／4択で正解（安定度10日）。誤答はフル
  await show(p,'recall','cv',30);await confirm(p,2);
  const b9=await p.evaluate(()=>{const a=document.querySelector('.flash .ans');const m=a.querySelector('details.more');return {brief:a.classList.contains('brief'),inMore:m?[...m.querySelectorAll('.aid-fig,.aid-ana,.aid-diff')].length:0,open:m&&m.open,point:!!a.querySelector(':scope > .point')};});
  console.log('慣れた語（思い出す式）',JSON.stringify(b9));ok(b9.brief&&b9.inMore===3&&!b9.open&&b9.point,'慣れた語の思い出す式で、図・たとえ・違いが「くわしく」に入らない');
  await p.evaluate(()=>{S.settings.defMode='choice';});
  await show(p,'choice','cv',10);await showOpts(p);await p.locator('.opt[data-id="cv"]').click();await confirm(p,2);
  ok(await p.locator('.flash .ans.brief').count()===1&&await p.locator('.ans > .aid-gist').count()===1&&await p.locator('.ans details.more .evm').count()===1,'慣れた語の4択の正解が短くならない');
  await show(p,'choice','cv',10);await showOpts(p);await p.locator('.opt:not([data-id="cv"])').first().click();await confirm(p,2);
  ok(await p.locator('.flash .ans.brief').count()===0&&await p.locator('.ans > .aid-fig').count()===1,'慣れた語でも誤答のときはフルで出す');
  await show(p,'choice','cv',3);await showOpts(p);await p.locator('.opt[data-id="cv"]').click();await confirm(p,2);
  ok(await p.locator('.flash .ans.brief').count()===0,'まだ不安定な語の正解が短くなっている');
  await p.evaluate(()=>{delete S.settings.defMode;});
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 4) iPhone SE 初代（320×568）の覚える画面：図の本体が最初の画面に入る（EVMは対象の語の行まで）
{const {c,p,errs}=await mk({W:320,H:568});
  for(const id of ['pv','cv','kotter','tuckman','communication_channels']){await show(p,'study',id);await p.clock.runFor(300);
    const r=await p.evaluate(()=>{const bar=document.getElementById('bar').getBoundingClientRect().top;const el=document.querySelector('.evm-r.hi,.evm-r.op,.steps li:nth-child(2),.fx-line');return {bar:Math.round(bar),el:el?Math.round(el.getBoundingClientRect().bottom):null};});
    console.log('SE first screen',id,JSON.stringify(r));ok(r.el&&r.el<=r.bar,`SE初代で ${id} の図の本体が最初の画面に入らない`);}
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

// 5) はみ出し・押す所44px（320/375/390）
for(const [W,H] of [[320,568],[375,667],[390,664]]){
  const {c,p,errs}=await mk({W,H});const bad=[],small=[];
  const look=async name=>{const r=await p.evaluate(()=>{const W=innerWidth;const bad=[];for(const el of document.querySelectorAll('body *')){if(el.closest('[hidden]'))continue;const r=el.getBoundingClientRect();if(r.width&&(r.right>W+0.5||r.left<-0.5)){bad.push((el.className||el.tagName)+':'+(el.textContent||'').slice(0,16));if(bad.length>3)break;}}
      for(const el of document.querySelectorAll('.flash .ans *, .pick-diff *'))if(el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).overflow!=='visible')bad.push('切れる:'+el.className);
      for(const el of document.querySelectorAll('.evm-gl')){const r=el.getBoundingClientRect(),q=el.closest('.evm-c').getBoundingClientRect();if(r.right>q.right+0.5)bad.push('図の札:'+el.textContent);}
      if(document.documentElement.scrollWidth>W)bad.push('scrollWidth '+document.documentElement.scrollWidth);
      const small=[...document.querySelectorAll('button,summary,input,textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&(r.height<44||r.width<44);}).map(e=>e.textContent.trim().slice(0,12)+':'+Math.round(e.getBoundingClientRect().height));
      return {bad,small};});
    if(r.bad.length)bad.push(name+': '+r.bad.join(','));if(r.small.length)small.push(name+': '+r.small.join(','));};
  await learn(p,['ev','ac','bac','gold_plating','change_request','sv','cpi','vac','lewin','adkar','bridges']);
  for(const id of ['pv','cv','tuckman','kotter','communication_channels','scope_creep']){
    await show(p,'study',id);await p.evaluate(()=>{const d=document.querySelector('details.more');if(d)d.open=true;});await look(id+' 覚える');
    await show(p,'choice',id);await showOpts(p);await p.locator(`.opt:not([data-id="${id}"])`).first().click();await confirm(p,2);await look(id+' 4択（不正解）');
    await show(p,'sit',id);await p.locator(`.opt`).first().click();await confirm(p,1);await look(id+' 状況');
    await show(p,'recall',id,30);await confirm(p,2);await p.evaluate(()=>{const d=document.querySelector('details.more');if(d)d.open=true;});await look(id+' 思い出す式（慣れた語）');
  }
  for(const id of ['sv','cpi','spi','eac','etc','vac','tcpi','eac_atypical','eac_cpi_spi','percent_complete','ac','bac','ev']){await show(p,'study',id);await look(id+' EVM');}
  if(W===320){const all=await p.evaluate(()=>{const out=[];const W=innerWidth;for(const t of TERMS){const box=h('div',{class:'flash'},answerBlock(t,{showTerm:true}));view.replaceChildren(box);box.querySelectorAll('details').forEach(d=>d.open=true);
      for(const el of box.querySelectorAll('*')){const r=el.getBoundingClientRect();if(r.width&&r.right>W+0.5){out.push(t.id+':'+(el.className||el.tagName));break;}}}return out;});
    console.log('全用語（320・くわしくを開く）はみ出し',all.length,all.slice(0,5));if(all.length)bad.push('全用語: '+all.slice(0,5).join(','));}
  console.log(`${W}x${H}`,'overflow',bad.length,bad.slice(0,3),'| small',small.length,small.slice(0,3));
  ok(bad.length===0,`${W}幅ではみ出し: ${bad.slice(0,4).join(' / ')}`);ok(small.length===0,`${W}幅で44px未満の押す所: ${small.slice(0,4).join(' / ')}`);
  ok(errs.length===0,'画面のエラー: '+errs.join(' | '));await c.close();}

console.log(fails.length?'AIDS NG\n- '+fails.join('\n- '):'AIDS OK');await b.close();process.exit(fails.length?1:0)})().catch(e=>{console.log('AIDS NG',e);process.exit(1);});
