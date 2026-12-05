/* Wellington Match Manager v3 — moteur pur (aucun accès DOM). Journal d'événements + horodatages.
   Tous les temps sont du "temps de match" en ms : l'horloge ne tourne que si s.running, donc pauses et mi-temps ne comptent jamais.
   L'état des joueuses est TOUJOURS recalculé par rejeu du journal (replay) : correction rétroactive, annulation et récupération sont exactes. */
(function (g) {
  'use strict';
  const E = {};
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
    const adv = t => { const d = t - cur; if (d > 0) { for (const id of order) { const p = P[id]; if (p.pos === 'out') continue; p.avail += d;
      if (p.pos === 'field') { p.play += d; if (id === gk) p.gk += d; } else p.bench += d; } cur = t; } };
    const ap = e => { const a = P[e.out], b = P[e.inn || e.id];
      switch (e.type) {
        case 'sub': if (a && b && a.pos === 'field' && b.pos === 'bench' && e.out !== gk && e.inn !== gk) { a.pos = 'bench'; b.pos = 'field'; a.chg = b.chg = e.t; a.subs++; b.subs++; return true; } return false;
        case 'enter': { const p = P[e.id]; if (p && p.pos === 'bench' && e.id !== gk && fc() < s.cfg.slots) { p.pos = 'field'; p.chg = e.t; p.subs++; return true; } return false; }
        case 'out': { const p = P[e.id]; if (p && p.pos !== 'out') { p.pos = 'out'; p.chg = e.t; if (e.id === gk) gk = null; return true; } return false; }
        case 'back': { const p = P[e.id]; if (p && p.pos === 'out') { p.pos = 'bench'; p.chg = e.t; return true; } return false; }
        case 'late': if (!P[e.id]) { add(e.id, e.name, 'bench', e.t); return true; } return false;
        case 'gk': { const n = P[e.id]; if (!n || n.pos === 'out' || e.id === gk) return false; const o = gk && P[gk];
          if (o && o.pos !== 'out') { o.pos = n.pos === 'field' ? 'field' : 'bench'; o.chg = e.t; } n.pos = 'field'; n.chg = e.t; gk = e.id; return true; }
      } return false; };
    for (const e of s.events.slice().sort((x, y) => x.t - y.t || x.n - y.n)) { if (e.t > tEnd) break; adv(e.t); if (!ap(e)) bad.push(e.n); }
    adv(tEnd);
    return { P, order, gk, bad, t: tEnd, fieldCount: fc() };
  }
  E.rep = (s, now) => replay(s, E.el(s, now));
  const pool = R => R.order.map(i => R.P[i]).filter(p => p.id !== R.gk && p.pos !== 'out');
  E.pool = pool;
  E.champ = p => p.play - p.gk;                          // temps de jeu comme joueuse de champ (base de l'équité)
  E.cavail = p => p.avail - p.gk;                        // disponibilité comme joueuse de champ
  E.gkProblem = (s, now) => { const R = E.rep(s, now); if (!R.gk) return 'Aucune gardienne désignée'; if (R.P[R.gk].pos !== 'field') return 'La gardienne n\'est pas sur le terrain'; return null; };

  // ---------- horloge ----------
  function finishPeriod(s, t, now) { s.breakStart = now; s.breakDuration = ((s.cfg.breaks || [])[s.period] ?? s.cfg.breakMin) * 6e4; s.nextDue = t; s.clock = t; s.running = false; s.ends[s.period] = t; s.period++; s.phase = s.period >= s.cfg.periods ? 'done' : 'break'; return s.phase === 'done' ? 'end' : 'periodEnd'; }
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
  E.setClock = (s, now, ms) => { const t = Math.max(pst(s), Math.min(pEnd(s), ms)); s.clock = t; s.runStart = now; s.events.forEach(e => { if (e.t > t) e.t = t; }); E.replan(s, now); return t; };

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
  E.back = (s, now, id, t) => add(s, now, { type: 'back', id }, t);
  E.addLate = (s, now, p, t) => add(s, now, { type: 'late', id: p.id, name: p.name }, t);
  E.setGk = (s, now, id, t) => add(s, now, { type: 'gk', id }, t);
  E.replaceInjuredGk = (s, now, id, t) => { const R = E.rep(s, now); if (R.gk && !E.setOut(s, now, R.gk, t)) return false; if (!E.setGk(s, now, id, t)) { if (R.gk) E.undo(s); return false; } return true; };
  E.undo = s => { if (!s.events.length) return null; let k = 0; s.events.forEach((e, i) => { if (e.n > s.events[k].n) k = i; }); return s.events.splice(k, 1)[0]; };
  E.apply = (s, now, r) => r.out ? E.sub(s, now, r.out, r.inn) : E.enter(s, now, r.inn);

  // ---------- équité ----------
  // Cible individuelle = part équitable des places de champ réellement occupées, proportionnelle à la disponibilité de chacune
  // (retard, blessure) : target_i = (Σ jeu + places × restant) × dispo_i / Σ dispo. Toujours ≤ dispo_i, donc jamais > durée du match.
  function needs(ps, S, Rem) {
    const n = ps.length, out = {}; if (!n) return out;
    const Se = Math.min(S, n), fin = ps.map(p => p.cavail + Rem), sumP = ps.reduce((a, p) => a + p.cplay, 0), share = (sumP + Se * Rem) / (fin.reduce((a, b) => a + b, 0) || 1);
    ps.forEach((p, i) => { out[p.id] = share * fin[i] - p.cplay; }); return out;
  }
  // Règle de choix UNIQUE, utilisée par le moteur réel ET par la simulation de planification.
  function choose(ps, S, Rem) {
    const nd = needs(ps, S, Rem), fl = ps.filter(p => p.pos === 'field').sort((a, b) => nd[a.id] - nd[b.id] || a.chg - b.chg),
      bn = ps.filter(p => p.pos === 'bench').sort((a, b) => nd[b.id] - nd[a.id] || a.chg - b.chg), res = [];
    for (let h = S - fl.length; h > 0 && bn.length; h--) res.push({ out: null, inn: bn.shift().id });          // places libres d'abord
    while (fl.length && bn.length && nd[bn[0].id] - nd[fl[0].id] > E.GAP) res.push({ out: fl.shift().id, inn: bn.shift().id });
    return res;
  }
  const toPs = R => pool(R).map(p => ({ id: p.id, pos: p.pos, cplay: E.champ(p), cavail: E.cavail(p), chg: p.chg }));
  E.hasBench = (s, now) => pool(E.rep(s, now)).some(p => p.pos === 'bench');
  E.propose = (s, now) => { const R = E.rep(s, now), rem = E.total(s) - R.t; if (rem < 3e4) return []; return choose(toPs(R), s.cfg.slots - 1, rem); };
  // Prévision sans mutation, calculée au temps projeté de rotation.
  E.preview = (s, now) => { const t = Math.min(E.total(s), Math.max(E.el(s, now), s.nextDue)), R = replay(s, t), rem = E.total(s) - t; return rem < 3e4 ? [] : choose(toPs(R), s.cfg.slots - 1, rem); };
  E.due = (s, now) => s.phase !== 'done' && E.el(s, now) >= s.nextDue && E.total(s) - E.el(s, now) >= 3e4 && E.hasBench(s, now);

  function simulate(ps0, S, blocks) {                    // blocks : [{d, swap}] — mêmes règles que le moteur réel, fins de période incluses
    const ps = ps0.map(p => ({ ...p })); let rem = blocks.reduce((a, b) => a + b.d, 0), T = 0;
    for (const b of blocks) {
      for (const p of ps) { p.cavail += b.d; if (p.pos === 'field') p.cplay += b.d; } rem -= b.d; T += b.d;
      if (b.swap && rem > 0) for (const r of choose(ps, S, rem)) { if (r.out) { const o = ps.find(p => p.id === r.out); o.pos = 'bench'; o.chg = T; } const n = ps.find(p => p.id === r.inn); n.pos = 'field'; n.chg = T; }
    }
    const nd = needs(ps, S, 0), v = ps.map(p => -nd[p.id]); return v.length ? Math.max(...v) - Math.min(...v) : 0;     // écart résiduel à la cible
  }
  const cands = (D, rot) => { const b = Math.max(1, Math.round(D / rot)), c = [b - 2, b - 1, b, b + 1, b + 2].filter(m => m >= 1 && (m === 1 || D / m >= E.MINF * rot) && D / m <= E.MAXF * rot * (m === 1 && D < rot ? 9 : 1)); return c.length ? c : [b]; };
  E.replan = (s, now) => {
    const R = E.rep(s, now), rot = s.cfg.rotMin * 6e4, rem = E.total(s) - R.t, ps = toPs(R), Rp = pEnd(s) - R.t, K = s.cfg.periods - s.period - 1;
    if (!ps.length || rem < 3e4 || !ps.some(p => p.pos === 'bench')) { s.nextDue = R.t + rot; return; }
    let best = null;
    for (const m1 of cands(Math.max(Rp, 1), rot)) for (const m2 of (K > 0 ? cands(pms(s), rot) : [1])) {
      const bl = []; for (let i = 0; i < m1; i++) bl.push({ d: Rp / m1, swap: true });
      for (let k = 0; k < K; k++) for (let i = 0; i < m2; i++) bl.push({ d: pms(s) / m2, swap: !(k === K - 1 && i === m2 - 1) });
      if (K === 0) bl[bl.length - 1].swap = false;
      const sc = simulate(ps, s.cfg.slots - 1, bl) + 4000 * (Math.abs(Rp / m1 - rot) / rot + (K > 0 ? Math.abs(pms(s) / m2 - rot) / rot : 0));
      if (!best || sc < best.sc) best = { sc, m1 };
    }
    // En dernière période, ajuster le premier bloc puis simuler les suivants.
    // Le moteur V2 ne comparait que des blocs égaux, laissant parfois 100 s d'écart.
    let delay = Rp / best.m1;
    if (K === 0 && Rp > 60000) {
      const minBlock = Math.min(30000, Rp / 2);
      for (let d = minBlock; d <= Math.min(Rp - minBlock, E.MAXF * rot); d += 1000) {
        for (const n of cands(Rp-d,rot)) {
          const rest=(Rp-d)/n; if(rest < minBlock || rest > E.MAXF*rot) continue;
          const blocks=[{d,swap:true}, ...Array.from({length:n},(_,i)=>({d:rest,swap:i<n-1}))];
          const sc=simulate(ps,s.cfg.slots-1,blocks)+4000*(Math.abs(d-rot)/rot);
          if(sc<best.sc){best.sc=sc;delay=d;}
        }
      }
    }
    s.nextDue = R.t + delay;
  };

  E.targets = (s, now) => { const R = E.rep(s, now), ps = toPs(R), nd = needs(ps, s.cfg.slots - 1, Math.max(0, E.total(s) - R.t)), o = {}; ps.forEach(p => { o[p.id] = p.cplay + nd[p.id]; }); return o; };
  E.summary = (s, now) => {
    const R = E.rep(s, now), ps = toPs(R), nd = needs(ps, s.cfg.slots - 1, 0), tg = {}, plain = ps.map(p => ({ ...p })),
      sumP = ps.reduce((a, p) => a + p.cplay, 0), sumA = ps.reduce((a, p) => a + p.cavail, 0);
    ps.forEach(p => { tg[p.id] = sumA ? sumP * p.cavail / sumA : 0; });
    const rows = R.order.map(i => R.P[i]).map(p => ({ id: p.id, name: p.name, gk: p.id === R.gk, wasGk: p.gk > 0, out: p.pos === 'out', play: p.play, gkMs: p.gk, champMs: p.play - p.gk, bench: p.bench, avail: p.avail, subs: p.subs,
      target: tg[p.id] == null ? null : tg[p.id], diff: tg[p.id] == null ? null : (p.play - p.gk) - tg[p.id] }));
    const res = rows.filter(r => r.diff != null).map(r => r.diff), full = rows.filter(r => r.diff != null && r.avail >= R.t - 1000).map(r => r.champMs);
    return { rows, duration: R.t, spread: res.length ? Math.max(...res) - Math.min(...res) : 0, rawSpread: full.length ? Math.max(...full) - Math.min(...full) : 0, ideal: s.cfg.slots - 1 };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else g.E = E;
})(typeof window !== 'undefined' ? window : this);

