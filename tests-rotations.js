const assert=require('node:assert/strict'),E=require('./engine');
let count=0; const check=(v,m)=>{assert.ok(v,m);count++};
function make(n,format,shift=0){const c={...E.FORMATS[format]},p=Array.from({length:n},(_,i)=>({id:String(i),name:'J'+i}));const field=p.slice(1).map(x=>x.id);for(let i=0;i<shift;i++)field.push(field.shift());return E.create(c,p,'0',field.slice(0,c.slots-1),0)}
for(const format of ['indoor','outdoor'])for(let n=5;n<=12;n++)for(let shift=0;shift<3;shift++){
 const s=make(n,format,shift),r=E.recommend(s);s.cfg.rotMin=r.interval/60000;E.start(s,0);let now=0,live=0,pauses=0,swaps=0;
 const points=E.schedule(s);for(let k=0;k<s.cfg.periods;k++){
  const end=(k+1)*s.cfg.periodMin*60000;
  for(const t of points.filter(t=>t>k*s.cfg.periodMin*60000&&t<end)){
   now=s.runStart+t-s.clock;s.nextDue=t;const pairs=E.preview(s,now);const R=E.rep(s,now);const b=E.pool(R).filter(p=>p.pos==='bench').length;
   if(format==='indoor'&&b)check(pairs.length===E.groupAt(s,E.pool(R),t,r.interval),'group size');
   if(pairs.length){check(E.applyBatch(s,now,pairs),'batch');live++;swaps+=pairs.length;}
   check(E.rep(s,now).bad.length===0,'journal');check(E.rep(s,now).gk==='0','keeper');
  }
  now=s.runStart+end-s.clock;E.tick(s,now);if(k<s.cfg.periods-1){s.nextDue=end;const pairs=E.preview(s,now);if(pairs.length){check(E.applyBatch(s,now,pairs),'pause batch');pauses++;swaps+=pairs.length;}now+=s.breakDuration;E.start(s,now);}
 }
 const R=E.rep(s,now);check(R.bad.length===0,'final journal');check(R.P['0'].play===E.total(s),'keeper time');check(JSON.stringify(E.pool(R).map(E.champ))===JSON.stringify(r.times),'simulation parity');check(live===r.live&&pauses===r.pauses&&swaps===r.swaps,'counts parity');
 if(shift===0)console.log(format,n,'interval',r.interval/1000,'s; spread',r.spread/1000,'s; live',live,'; pauses',pauses,'; substitutions',swaps);
}
const s=make(11,'indoor');s.cfg.rotMin=2.5;E.start(s,0);check(E.preview(s,0).length===2,'first group');check(E.applyBatch(s,60000,E.preview(s,0)),'early validation');E.replan(s,60000);check(E.preview(s,60000).length>0,'next preview');
console.log(count,'assertions réussies');
