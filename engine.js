/* Wellington Match Manager v3 — moteur pur (aucun accès DOM). Journal d'événements + horodatages.
   Tous les temps sont du "temps de match" en ms : l'horloge ne tourne que si s.running, donc pauses et mi-temps ne comptent jamais.
   L'état des joueuses est TOUJOURS recalculé par rejeu du journal (replay) : correction rétroactive, annulation et récupération sont exactes. */
(function (g) {
  'use strict';
  const E = {};
  // Pauses collectives : une minute de repos réduit d'une minute la charge
  // physique modélisée, sans modifier les compteurs de jeu ni de banc.
  // Sources : voir README. Outdoor U11 : RS LFH 2025-2026 (2×25', 6 à 12 joueuses, 8×8) ; Indoor U11 : règles de jeu Indoor U8-U12 Hockey Belgium (max 6 dont gardienne, 4×10').
  // Aucune source 2026-2027 n'a été trouvée : tous ces réglages restent modifiables.
  E.FORMATS = {
    outdoor: { label: 'Outdoor', slots: 8, periods: 2, periodMin: 25, breakMin: 10, rotMin: 5 },
    indoor:  { label: 'Indoor',  slots: 6, periods: 4, periodMin: 10, breakMin: 1, breaks: [1, 3, 1], rotMin: 5 }
  };
  E.GAP = 20000; E.MINF = 0.6; E.MAXF = 1.45;           // écart minimal pour échanger ; bornes de longueur de bloc / intervalle visé
  const pms = s => s.cfg.periodMin * 6e4;
  const pst = s => s.period ? s.ends[s.period - 1] : 0;
  const pEnd = s => pst(s) + pms(s);
  E.total = s => pst(s) + (s.cfg.periods - s.period) * pms(s);                    // durée totale prévue (périodes terminées = durée réelle)
  E.el = (s, now) => Math.min(s.running ? s.clock + Math.max(0, now - s.runStart) : s.clock, pEnd(s));

  E.create = (cfg, roster, gk, field, now) => ({
    v: 3, cfg: { ...cfg }, roster: roster.map(p => ({ id: p.id, name: p.name })), gk0: gk, field0: field.slice(),
    events: [], seq: 0, clock: 0, running: false, runStart: 0, seen: now || 0, period: 0, ends: [], phase: 'ready', nextDue: cfg.rotMin * 6e4
  });

  // ---------- rejeu du journal ----------
  function replay(s, tEnd) {
    const P = {}, order = [], bad = []; let gk = s.gk0, cur = 0;
    const add = (id, name, pos, t) => { P[id] = { id, name, pos, play: 0, gk: 0, bench: 0, avail: 0, chg: t, subs: 0 }; order.push(id); };
    s.roster.forEach(r => add(r.id, r.name, (s.field0.includes(r.id) || r.id === s.gk0) ? 'field' : 'bench', 0));
    const fc = () => order.filter(i => P[i].pos === 'field').length;
    const adv = t => { const d = t - cur; if (d > 0) { for (const id of order) { const p = P[id]; if (p.pos === 'out' || p.pos === 'gone') continue; p.avail += d;
      if (p.pos === 'field') { p.play += d; if (id === gk) p.gk += d; } else p.bench += d; } cur = t; } };
    const ap = e => { const a = P[e.out], b = P[e.inn || e.id];
      switch (e.type) {
        case 'sub': if (a && b && a.pos === 'field' && b.pos === 'bench' && e.out !== gk && e.inn !== gk) { a.pos = 'bench'; b.pos = 'field'; a.chg = b.chg = e.t; a.subs++; b.subs++; return true; } return false;
        case 'enter': { const p = P[e.id]; if (p && p.pos === 'bench' && e.id !== gk && fc() < s.cfg.slots) { p.pos = 'field'; p.chg = e.t; p.subs++; return true; } return false; }
        case 'out': case 'gone': { const p = P[e.id]; if (p && p.pos !== 'gone' && (p.pos !== 'out' || e.type==='gone')) { p.pos = e.type; p.chg = e.t; if (e.id === gk) gk = null; return true; } return false; }
        case 'back': { const p = P[e.id]; if (p && p.pos === 'out') { p.pos = 'bench'; p.chg = e.t; return true; } return false; }
        case 'late': if (!P[e.id]) { add(e.id, e.name, 'bench', e.t); return true; } return false;
        case 'gk': { const n = P[e.id]; if (!n || ['out','gone'].includes(n.pos) || e.id === gk || (!gk && n.pos==='bench' && fc()>=s.cfg.slots)) return false; const o = gk && P[gk];
          if (o && !['out','gone'].includes(o.pos)) { o.pos = n.pos === 'field' ? 'field' : 'bench'; o.chg = e.t; } n.pos = 'field'; n.chg = e.t; gk = e.id; return true; }
      } return false; };
    for (const e of s.events.slice().sort((x, y) => x.t - y.t || x.n - y.n)) { if (e.t > tEnd) break; adv(e.t); if (!ap(e)) bad.push(e.n); }
    adv(tEnd);
    return { P, order, gk, bad, t: tEnd, fieldCount: fc() };
  }
  E.rep = (s, now) => replay(s, E.el(s, now));
  const pool = R => R.order.map(i => R.P[i]).filter(p => p.id !== R.gk && !['out','gone'].includes(p.pos));
  E.pool = pool;
  E.champ = p => p.play - p.gk;                          // temps de jeu comme joueuse de champ (base de l'équité)
  E.cavail = p => p.avail - p.gk;                        // disponibilité comme joueuse de champ
  E.gkProblem = (s, now) => { const R = E.rep(s, now); if (!R.gk) return 'Aucune gardienne désignée'; if (R.P[R.gk].pos !== 'field') return 'La gardienne n\'est pas sur le terrain'; return null; };

  // ---------- horloge ----------
  function finishPeriod(s, t, now) { s.breakStart = now; s.breakDuration = ((s.cfg.breaks || [])[s.period] ?? s.cfg.breakMin) * 6e4; s.clock = t; s.running = false; s.ends[s.period] = t; s.period++; s.phase = s.period >= s.cfg.periods ? 'done' : 'break'; if(s.phase==='break'&&s.nextDue>t)E.replan(s,now); return s.phase === 'done' ? 'end' : 'periodEnd'; }
  E.breakLeft = (s, now) => s.phase === 'break' ? Math.max(0, (s.breakDuration || 0) - Math.max(0, now - s.breakStart)) : 0;
  E.start = (s, now) => { if (s.running || s.phase === 'done') return; const first = s.phase === 'ready'; s.running = true; s.runStart = now; s.seen = now; s.phase = 'play'; if (first) E.replan(s, now); };
  E.pause = (s, now) => { if (!s.running) return; s.clock = E.el(s, now); s.running = false; s.phase = 'paused'; s.seen = now; };
  E.tick = (s, now) => {
    if (s.running && now < s.seen) s.runStart -= (s.seen - now);   // l'heure du téléphone a reculé : on ne perd/ne crée aucun temps
    s.seen = now;
    if (!s.running || s.clock + Math.max(0, now - s.runStart) < pEnd(s)) return null;
    return finishPeriod(s, pEnd(s), now - Math.max(0, s.clock + now - s.runStart - pEnd(s)));
  };
  E.endPeriodNow = (s, now) => { if (!['play','paused'].includes(s.phase) || s.period >= s.cfg.periods) return null; const t = E.el(s, now); s.running = false; return finishPeriod(s, t, now); };  // coup de sifflet réel
  E.setClock = (s, now, ms) => { const t = Math.max(pst(s), Math.min(pEnd(s), ms)); const old=s.events.map(e=>e.t);s.events.forEach(e=>{if(e.t>t)e.t=t;});if(replay(s,t).bad.length){s.events.forEach((e,i)=>e.t=old[i]);return null;}s.clock=t;s.runStart=now;E.replan(s,now);return t;};

  // ---------- événements (validés par rejeu ; refusés s'ils créent une incohérence) ----------
  function add(s, now, e, t) {
    const tt = Math.max(0, Math.min(E.el(s, now), t == null ? E.el(s, now) : t)), before = replay(s, E.total(s)).bad.length;
    e.t = tt; e.n = ++s.seq; s.events.push(e);
    if (replay(s, E.total(s)).bad.length > before) { s.events.pop(); s.seq--; return false; }
    return true;
  }
  E.sub = (s, now, out, inn, t) => add(s, now, { type: 'sub', out, inn }, t);
  E.enter = (s, now, id, t) => add(s, now, { type: 'enter', id }, t);
  E.setOut = (s, now, id, t) => add(s, now, { type: 'out', id }, t);
  E.setGone = (s, now, id, t) => add(s, now, { type: 'gone', id }, t);
  E.back = (s, now, id, t) => add(s, now, { type: 'back', id }, t);
  E.addLate = (s, now, p, t) => add(s, now, { type: 'late', id: p.id, name: p.name }, t);
  E.setGk = (s, now, id, t) => add(s, now, { type: 'gk', id }, t);
  E.replaceInjuredGk = (s, now, id, t) => { const R = E.rep(s, now); if (R.gk && !E.setOut(s, now, R.gk, t)) return false; if (!E.setGk(s, now, id, t)) { if (R.gk) E.undo(s); return false; } if(R.gk){const group=s.seq;s.events.slice(-2).forEach(e=>e.group=group);} return true; };
  E.undo = s => { if (!s.events.length) return null; let k = 0; s.events.forEach((e, i) => { if (e.n > s.events[k].n) k = i; }); const e=s.events[k];if(e.group!=null)s.events=s.events.filter(x=>x.group!==e.group);else s.events.splice(k,1);return e; };
  E.apply = (s, now, r) => r.out ? E.sub(s, now, r.out, r.inn) : E.enter(s, now, r.inn);
  E.applyBatch=(s,now,pairs)=>{const len=s.events.length,seq=s.seq,used=new Set();for(const p of pairs){if(used.has(p.inn)||(p.out&&used.has(p.out))||!E.apply(s,now,p)){s.events.length=len;s.seq=seq;return false;}used.add(p.inn);if(p.out)used.add(p.out);}s.events.slice(len).forEach(e=>e.group=s.seq);return pairs.length>0;};

  // ---------- équité ----------
  // Cible individuelle = part équitable des places de champ réellement occupées, proportionnelle à la disponibilité de chacune
  // (retard, blessure) : target_i = (Σ jeu + places × restant) × dispo_i / Σ dispo. Toujours ≤ dispo_i, donc jamais > durée du match.
  function needs(ps, S, Rem) {
    const n = ps.length, out = {}; if (!n) return out;
    const Se = Math.min(S, n), fin = ps.map(p => p.cavail + Rem), sumP = ps.reduce((a, p) => a + p.cplay, 0), share = (sumP + Se * Rem) / (fin.reduce((a, b) => a + b, 0) || 1);
    ps.forEach((p, i) => { out[p.id] = share * fin[i] - p.cplay; }); return out;
  }
  // Règle de choix UNIQUE, utilisée par le moteur réel ET par la simulation de planification.
  function choose(ps, S, Rem, group = null) {
    const nd = needs(ps, S, Rem), fl = ps.filter(p => p.pos === 'field').sort((a, b) => nd[a.id] - nd[b.id] || a.chg - b.chg),
      bn = ps.filter(p => p.pos === 'bench').sort((a, b) => nd[b.id] - nd[a.id] || a.chg - b.chg), res = [];
    for (let h = S - fl.length; h > 0 && bn.length; h--) res.push({ out: null, inn: bn.shift().id });          // places libres d'abord
    let swaps = 0;
    while (fl.length && bn.length && (group !== null ? swaps < group : nd[bn[0].id] - nd[fl[0].id] > E.GAP)) { res.push({ out: fl.shift().id, inn: bn.shift().id }); swaps++; }
    return res;
  }
  const toPs = R => pool(R).map(p => ({ id: p.id, pos: p.pos, cplay: E.champ(p), cavail: E.cavail(p), chg: p.chg }));
  E.hasBench = (s, now) => pool(E.rep(s, now)).some(p => p.pos === 'bench');
  // Indoor : groupes décalés, dimensionnés sur le banc réellement disponible.
  // L'index des créneaux (hors pauses) alterne 2/3 pour cinq remplaçantes.
  // Aux pauses, les échanges utiles peuvent renouveler tout le terrain.
  const boundaries = s => { let base=0; return Array.from({length:s.cfg.periods-1},(_,i)=>{base=s.ends[i]??(base+pms(s));return base;}); };
  function groupAt(s, ps, t, interval) {
    if (s.cfg.label !== 'Indoor' || boundaries(s).includes(t)) return null;
    const b=ps.filter(p=>p.pos==='bench').length;
    if(b<=3)return b;
    if(b===4)return 2;
    if(b===5){const live=E.schedule(s,interval).filter(x=>!boundaries(s).includes(x));const i=Math.max(0,live.filter(x=>x<=t).length-1);return i%2===0?2:3;}
    return 3;
  }
  E.groupAt=groupAt;
  E.propose = (s, now) => { const R = E.rep(s, now), rem = E.total(s) - R.t, ps=toPs(R); if (!R.gk || rem < 3e4) return []; return choose(ps, s.cfg.slots - 1, rem, groupAt(s,ps,s.nextDue,s.cfg.rotMin*60000)); };
  // Prévision sans mutation, calculée au temps projeté de rotation.
  E.preview = (s, now) => { const actual=E.rep(s,now);if(!actual.gk)return [];if(actual.fieldCount<s.cfg.slots&&E.hasBench(s,now))return choose(toPs(actual),s.cfg.slots-1,E.total(s)-actual.t).filter(p=>!p.out); const t = Math.min(E.total(s), Math.max(E.el(s, now), s.nextDue)), R = replay(s, t), rem = E.total(s) - t, ps=toPs(R); return rem < 3e4 ? [] : choose(ps, s.cfg.slots - 1, rem, groupAt(s,ps,s.nextDue,s.cfg.rotMin*60000)); };
  E.due = (s, now) => s.phase !== 'done' && E.el(s, now) >= s.nextDue && E.total(s) - E.el(s, now) >= 3e4 && E.hasBench(s, now);

  E.schedule = (s, interval = s.cfg.rotMin * 60000) => {
    interval=Math.max(60000,Math.round(interval)); const result = []; let base = 0;
    for (let k=0;k<s.cfg.periods;k++) {
      const end = s.ends[k] ?? (base+pms(s));
      for(let t=base+interval;t<end-60000;t+=interval) result.push(t);
      if(k<s.cfg.periods-1) result.push(end);
      base=end;
    } return result;
  };
  E.simulate = (s, interval, now) => {
    const R=now==null?replay(s,0):E.rep(s,now), ps=toPs(R), S=s.cfg.slots-1, T=now==null?s.cfg.periods*pms(s):E.total(s);
    let last=R.t, swaps=0, live=0, pauses=0, maxField=0,maxBench=0,maxEffort=0;
    for(const p of ps)p.effort=p.pos==='field'?Math.max(0,R.t-p.chg):0;
    const points=E.schedule(s,interval).filter(t=>t>R.t && t<T);const bounds=Array.from({length:s.cfg.periods-1},(_,i)=>s.ends[i]??((s.ends[s.ends.length-1]||0)+(i-s.ends.length+1)*pms(s))); 
    for(const t of [...points,T]) {
      for(const p of ps){p.cavail+=t-last;if(p.pos==='field')p.cplay+=t-last;
        if(p.pos==='field'){maxField=Math.max(maxField,t-p.chg);p.effort+=t-last;maxEffort=Math.max(maxEffort,p.effort);}else maxBench=Math.max(maxBench,t-p.chg);}
      if(t<T){const boundary=bounds.indexOf(t);const pairs=choose(ps,S,T-t,groupAt(s,ps,t,interval));if(pairs.length){swaps+=pairs.length;if(boundary>=0)pauses++;else live++;}
        for(const r of pairs){if(r.out){const o=ps.find(p=>p.id===r.out);o.pos='bench';o.chg=t;o.effort=0;}const n=ps.find(p=>p.id===r.inn);n.pos='field';n.chg=t;n.effort=0;}if(boundary>=0){const rest=((s.cfg.breaks||[])[boundary]??s.cfg.breakMin)*60000;for(const p of ps)p.effort=Math.max(0,p.effort-rest);}}
      last=t;
    }
    const times=ps.map(p=>p.cplay), values=now==null?times:Object.values(needs(ps,S,0)), spread=values.length?Math.max(...values)-Math.min(...values):0;
    return {interval, times,spread,swaps,live,pauses,maxField,maxBench,maxEffort};
  };
  E.recommend = (s,now) => {
    const candidates=(s.cfg.label==='Indoor'?[100,120,130,150,160,170,180,200,210,240,270,290,300,320,330,360]:[120,150,180,200,210,240,270,300,330,360]).map(x=>E.simulate(s,x*1000,now));
    const score=r=>(s.cfg.label==='Indoor'?Math.max(0,r.spread-120000)*20+Math.max(0,r.spread-60000)*2:Math.max(0,r.spread-60000)*10) + r.live*11000+r.pauses*2000+r.swaps*500+Math.max(0,r.maxBench-360000)*.15+Math.max(0,r.maxField-600000)*.08+Math.max(0,r.maxEffort-600000)*.001;
    return candidates.sort((a,b)=>score(a)-score(b)||a.interval-b.interval)[0];
  };
  E.replan = (s,now) => {
    const t=E.el(s,now), interval=s.cfg.rotMin*60000;const R=E.rep(s,now);if(R.gk&&R.fieldCount<s.cfg.slots&&pool(R).some(p=>p.pos==='bench')){s.nextDue=t;return;}
    const last=s.events.filter(e=>['sub','enter'].includes(e.type)).reduce((m,e)=>Math.max(m,e.t),-Infinity);
    const min=Math.max(t,last+Math.min(60000,interval/2));
    s.nextDue=E.schedule(s).find(x=>x>=min && x>last) ?? E.total(s);
  };
  E.targets = (s, now) => { const R = E.rep(s, now), ps = toPs(R), nd = needs(ps, s.cfg.slots - 1, Math.max(0, E.total(s) - R.t)), o = {}; ps.forEach(p => { o[p.id] = p.cplay + nd[p.id]; }); return o; };
  E.summary = (s, now) => {
    const R = E.rep(s, now), ps = R.order.map(i=>R.P[i]).filter(p=>E.cavail(p)>0).map(p=>({id:p.id,cavail:E.cavail(p),cplay:E.champ(p)})), tg = {},
      sumP = ps.reduce((a, p) => a + p.cplay, 0), sumA = ps.reduce((a, p) => a + p.cavail, 0);
    ps.forEach(p => { tg[p.id] = sumA ? sumP * p.cavail / sumA : 0; });
    const rows = R.order.map(i => R.P[i]).map(p => ({ id: p.id, name: p.name, gk: p.id === R.gk, wasGk: p.gk > 0, out: ['out','gone'].includes(p.pos), play: p.play, gkMs: p.gk, champMs: p.play - p.gk, bench: p.bench, avail: p.avail, subs: p.subs,
      target: tg[p.id] == null ? null : tg[p.id], diff: tg[p.id] == null ? null : (p.play - p.gk) - tg[p.id] }));
    const res = rows.filter(r => r.diff != null).map(r => r.diff), full = rows.filter(r => r.diff != null && r.avail-r.gkMs >= R.t - 1000).map(r => r.champMs);
    return { rows, duration: R.t, spread: res.length ? Math.max(...res) - Math.min(...res) : 0, rawSpread: full.length ? Math.max(...full) - Math.min(...full) : 0, ideal: s.cfg.slots - 1 };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else g.E = E;
})(typeof window !== 'undefined' ? window : this);

