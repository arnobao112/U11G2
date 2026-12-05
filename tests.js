const E = require('./engine.js');
let count=0; const assert=require('node:assert/strict');
function T(name, f){try{f();count++;console.log('PASS '+name)}catch(e){console.error('FAIL '+name,e);process.exitCode=1}}
const roster=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Test '+i}));
function create(n=10,format='indoor'){return E.create(E.FORMATS[format],roster(n),'p0',roster(Math.min(n,E.FORMATS[format].slots)).slice(1).map(p=>p.id),0)}
T('Indoor 6 / 4x10 / pauses 1-3-1',()=>{assert.equal(E.FORMATS.indoor.slots,6);assert.deepEqual(E.FORMATS.indoor.breaks,[1,3,1]);assert.equal(E.total(create()),2400000)});
T('Outdoor configuration V2 conservée',()=>assert.deepEqual(E.FORMATS.outdoor,{label:'Outdoor',slots:8,periods:2,periodMin:25,breakMin:10,rotMin:5}));
T('Prévision projetée, sans mutation ni journal',()=>{let s=create();E.start(s,0);const before=JSON.stringify(s),pr=E.preview(s,0);assert.ok(pr.length);assert.equal(JSON.stringify(s),before);assert.deepEqual(pr,E.propose(s,s.nextDue));assert.equal(s.events.length,0);assert.ok(pr.every(r=>r.out!=='p0'&&r.inn!=='p0'))});
T('Validation individuelle exacte et collective cohérente',()=>{let s=create();E.start(s,0);let t=s.nextDue,pr=E.preview(s,0);assert.ok(E.apply(s,t,pr[0]));assert.equal(s.events.length,1);pr.slice(1).forEach(r=>assert.ok(E.apply(s,t,r)));assert.equal(E.rep(s,t).bad.length,0);assert.equal(E.rep(s,t).fieldCount,6)});
T('Refus gardienne et changement invalide sans journal',()=>{let s=create();assert.equal(E.sub(s,0,'p0','p8'),false);assert.equal(E.sub(s,0,'p8','p9'),false);assert.equal(s.events.length,0)});
T('Pauses 1/3/1, temps figés, reprise manuelle, changements possibles',()=>{let s=create(),now=0;E.start(s,now);for(let i=0;i<4;i++){now+=600000;assert.equal(E.tick(s,now),i===3?'end':'periodEnd');assert.equal(E.el(s,now),(i+1)*600000);if(i===3)break;const duration=[60000,180000,60000][i];assert.equal(E.breakLeft(s,now),duration);const plays=E.rep(s,now).order.map(id=>E.rep(s,now).P[id].play);const pr=E.propose(s,now);pr.forEach(r=>assert.ok(E.apply(s,now,r)));now+=duration+20000;assert.deepEqual(E.rep(s,now).order.map(id=>E.rep(s,now).P[id].play),plays);assert.equal(s.running,false);assert.equal(E.breakLeft(s,now),0);E.replan(s,now);E.start(s,now)}assert.equal(E.summary(s,now).duration,2400000)});
T('Ajout tardif disponibilité réelle et id unique',()=>{let s=create();E.start(s,0);assert.ok(E.addLate(s,120000,{id:'late',name:'Renfort'}));assert.equal(E.addLate(s,120000,{id:'late',name:'Doublon'}),false);const p=E.rep(s,180000).P.late;assert.equal(p.avail,60000);assert.equal(p.bench,60000);assert.equal(p.play,0);assert.ok(E.targets(s,180000).late<E.targets(s,180000).p9)});
T('Blessure, retour, gardienne, somme occupation réelle',()=>{let s=create();E.start(s,0);assert.ok(E.setOut(s,60000,'p1'));assert.ok(E.enter(s,90000,'p6'));assert.ok(E.back(s,120000,'p1'));let R=E.rep(s,180000);assert.equal(R.P.p1.avail,120000);assert.equal(R.order.reduce((n,id)=>n+R.P[id].play,0),6*180000-30000);assert.ok(E.replaceInjuredGk(s,180000,'p7'));assert.equal(E.gkProblem(s,180000),null);assert.equal(E.rep(s,180000).P.p0.pos,'out')});
T('Correction rétroactive et annulation',()=>{let s=create();E.start(s,0);assert.ok(E.sub(s,180000,'p1','p8',60000));let R=E.rep(s,180000);assert.equal(R.P.p1.play,60000);assert.equal(R.P.p8.play,120000);E.undo(s);assert.equal(E.rep(s,180000).P.p1.play,180000)});
T('Pause et recul horloge sans temps négatif',()=>{let s=create();E.start(s,100000);E.tick(s,160000);E.tick(s,150000);assert.equal(E.el(s,150000),60000);E.pause(s,150000);assert.equal(E.el(s,900000),60000)});
T('Récupération par sérialisation identique',()=>{let s=create();E.start(s,0);E.sub(s,120000,'p1','p9');let recovered=JSON.parse(JSON.stringify(s));assert.deepEqual(E.rep(s,200000),E.rep(recovered,200000))});
for(const format of ['indoor','outdoor']) for(let n=6;n<=12;n++) T(`${format} ${n} : match entier, équité et conservation temps`,()=>{
 let s=create(n,format),now=0;E.start(s,now);let guard=0;
 while(s.phase!=='done'&&guard++<300){const t=E.el(s,now),end=(s.period?s.ends[s.period-1]:0)+s.cfg.periodMin*60000;
 const target=Math.min(end, Math.max(t+1,s.nextDue));now+=target-t;const result=E.tick(s,now);
 if(result==='end')break;
 const pr=E.propose(s,now);pr.forEach(r=>assert.ok(E.apply(s,now,r)));E.replan(s,now);
 if(s.phase==='break'){now+=s.breakDuration;E.start(s,now)}
 }
 assert.ok(guard<300);const R=E.rep(s,now),sm=E.summary(s,now);assert.equal(R.bad.length,0);assert.equal(R.order.reduce((sum,id)=>sum+R.P[id].play,0),Math.min(n,s.cfg.slots)*R.t);assert.equal(R.P.p0.play,R.t);assert.ok(sm.rows.every(p=>p.target===null||p.target<=p.avail+1));console.log('INFO écart '+format+' '+n+': '+Math.round(sm.spread/1000)+' s');assert.ok(sm.spread<60000,'écart final inférieur à 60 s');
});
console.log(`${count} tests moteur réussis`);
