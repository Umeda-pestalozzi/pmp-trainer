// 学習計画の見込み計算（参考用。アプリ本体とは別の簡易モデル）。node tools/simulate.js
// 1日30分・試験日まで91日として、覚え始める語数と試験日に思い出せる見込みの語数を出す
const F=require('../vendor/ts-fsrs-5.4.2.umd.js');
const terms=require('../dist-web/terms.json');
const order=[1,2,3].flatMap(t=>terms.filter(x=>(x.tier||1)===t));
function run({rev,sitTiers,retIntro,views,minutes=30,seed=1}){
  let rnd=seed;const R=()=>((rnd=(rnd*16807)%2147483647)/2147483647);
  const DAYS=91,STOP=21,FINAL=14,cap=minutes*3;const start=new Date('2026-12-13T08:00:00+09:00');
  const cards=[];let intro=0;
  const sch=left=>F.fsrs(F.generatorParameters({request_retention:left<=FINAL?0.95:left>STOP?retIntro:0.9,maximum_interval:Math.max(1,left-2),enable_fuzz:false}));
  const add=(note,kind,now)=>cards.push({note,kind,c:F.createEmptyCard(now),born:now});
  for(let d=0;d<DAYS;d++){
    const left=DAYS-d;const f=sch(left);let now=new Date(+start+d*864e5);const eod=new Date(+now+20*3600e3);let n=0;
    const ans=(card,first)=>{const r=first?F.Rating.Again:(card.c.state===2?(R()<f.get_retrievability(card.c,now,false)?F.Rating.Good:F.Rating.Again):F.Rating.Good);
      card.c=f.next(card.c,now,r).card;n++;now=new Date(+now+20e3);};
    const flush=()=>{for(let k=0;k<20&&n<cap;k++){const l=cards.filter(c=>c.c.state!==2&&c.c.state!==0&&c.c.due<=new Date(+now+20*60e3));if(!l.length)break;for(const c of l){if(n>=cap)break;now=new Date(Math.max(+now,+c.c.due));ans(c);}}};
    // reviews
    for(const c of cards.filter(c=>c.c.state===2&&c.c.due<eod).sort((a,b)=>a.c.due-b.c.due)){if(n>=cap)break;ans(c);flush();}
    flush();
    if(left>STOP&&n<cap){
      const due=cards.filter(c=>c.c.state===2&&c.c.due<eod).length;
      const pace=Math.ceil((order.length-intro)/Math.max(1,left-STOP));
      const byTime=Math.max(0,Math.floor((cap-n-due)/views));let q=Math.min(pace,byTime);
      // unlocks
      let ex=Math.max(3,Math.min(pace,8,byTime+3));
      for(const c of cards.filter(c=>c.kind==='def')){if(ex<=0)break;const t=order[c.note];
        const has=k=>cards.some(x=>x.note===c.note&&x.kind===k);
        if(rev&&!has('rev')&&(now-c.born)>12*3600e3){add(c.note,'rev',now);ex--;continue;}
        if(sitTiers.includes(t.tier||1)&&!has('sit')&&c.c.reps>=4&&(now-c.born)>36*3600e3){add(c.note,'sit',now);ex--;}}
      for(let i=0;i<q&&intro<order.length;i++){add(intro++,'def',now);}
      for(const c of cards.filter(c=>c.c.state===0)){if(n>=cap)break;ans(c,c.kind==='def');}
      flush();
    }
  }
  const exam=new Date(+start+DAYS*864e5);const f=sch(0);
  const defs=cards.filter(c=>c.kind==='def');const ret=defs.reduce((a,c)=>a+f.get_retrievability(c.c,exam,false),0);
  return {introduced:intro,expectedKnownAt試験:Math.round(ret),sit:cards.filter(c=>c.kind==='sit').length};
}
console.log('今まで',run({rev:true,sitTiers:[1,2,3],retIntro:0.9,views:6}));
console.log('簡素化',run({rev:false,sitTiers:[1],retIntro:0.85,views:6}));
console.log('簡素化 views4',run({rev:false,sitTiers:[1],retIntro:0.85,views:4}));
console.log('簡素化 views3',run({rev:false,sitTiers:[1],retIntro:0.85,views:3}));
