const assert=require('node:assert/strict'),E=require('./engine');
const s=E.create({...E.FORMATS.indoor,rotMin:2.5},Array.from({length:11},(_,i)=>({id:String(i),name:'J'+i})),'0',['1','2','3','4','5'],0); E.start(s,0);
const due=s.nextDue, pairs=E.preview(s,0), initial=E.rep(s,0); assert(pairs.length>=2);
for(let t=0;t<=due+180000;t+=1000){E.tick(s,t);E.preview(s,t);assert.equal(s.events.length,0);assert.equal(s.nextDue,due);}
let now=due+180000; let r=E.rep(s,now);for(const id of r.order){assert.equal(r.P[id].pos,initial.P[id].pos);assert.equal(r.P[id].play,initial.P[id].pos==='bench'?0:now);}
assert(E.apply(s,now,pairs[0]));assert.equal(s.events.length,1);assert.equal(s.events[0].t,now);E.tick(s,now+1000);assert.equal(s.events.length,1);assert(E.applyBatch(s,now+1000,pairs.slice(1)));assert.equal(s.events.length,pairs.length);E.replan(s,now+1000);
const q=E.create({...E.FORMATS.indoor},Array.from({length:7},(_,i)=>({id:String(i),name:'J'+i})),'0',['1','2','3','4','5'],0);E.start(q,0);const d=q.nextDue;const p=E.preview(q,0);E.tick(q,600000);assert.equal(q.phase,'break');assert.equal(q.events.length,0);assert.equal(q.nextDue,d);E.tick(q,660000);assert.equal(q.events.length,0);E.start(q,660000);E.tick(q,690000);assert.equal(q.events.length,0);assert(E.applyBatch(q,690000,p));assert.equal(q.events[0].t,630000);
console.log('Validation explicite : retard 3 min, validation partielle, interquart, reprise et horodatage : OK');
