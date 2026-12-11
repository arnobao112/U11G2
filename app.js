/* Wellington U11G2 – Match Manager v3 — interface. La logique est dans engine.js. Données : localStorage uniquement (clés wmm3.* et configuration Outdoor wmm2.formats), aucun envoi réseau. */
'use strict';
const $ = s => document.querySelector(s), HTTP = /^https?:$/.test(location.protocol);
let toastMsg = '';
const LS = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('⚠️ Sauvegarde locale impossible : ' + (e && e.name || 'erreur') + ' (stockage plein ou bloqué)'); return false; } } };
function toast(m) { toastMsg = m; const t = $('#toast'); if (t) t.textContent = m; else { const d = document.createElement('div'); d.id = 'toast'; d.className = 'toast'; d.textContent = m; d.onclick = () => d.remove(); document.body.appendChild(d); } }
const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEFAULT_PLAYERS = ['Louise','Jeanne','Léa Ha.','Capucine','Lea Ho.','Nora','Théodora','Charline','Sofia','Charlie','Violette','Charlotte'].map((first,i) => ({id:'w'+i,first,last:'',formats:i<10?['indoor','outdoor']:['outdoor']}));
let players = LS.get('wmm3.players', DEFAULT_PLAYERS), formats = LS.get('wmm2.formats', JSON.parse(JSON.stringify(E.FORMATS))), M = LS.get('wmm3.cur', LS.get('wmm2.cur', null));
for (const k of ['outdoor','indoor']) formats[k] = Object.assign({}, E.FORMATS[k], formats[k]);
formats.indoor = {...E.FORMATS.indoor};
if (M && M.cfg.label === 'Indoor' && !M.cfg.breaks) M.cfg = {...M.cfg, breaks:[1,3,1]};
if(M) LS.set('wmm3.cur',M);
if(M&&M.cfg&&M.v===3&&!M.names){M.names=Object.fromEntries(M.roster.map(p=>[p.id,{s:p.name,f:p.name}]));M.allNames={};}
if (M && M.phase === 'done') { M = null; removeLocal('wmm3.cur'); }
if (M && M.phase === 'break' && !Number.isFinite(M.breakStart)) { M.breakStart = Date.now(); M.breakDuration = ((M.cfg.breaks || [])[M.period-1] ?? M.cfg.breakMin) * 60000; }
function removeLocal(k) { try { localStorage.removeItem(k); } catch(e) { toast('Stockage local inaccessible'); } }
for (const k of ['wmm2.hist','wmm3.hist','wmm2.cur']) removeLocal(k);
const eligible = () => players.filter(p => !p.formats || p.formats.includes(V.fmt));
let V = { screen: 'home', fmt: 'outdoor', sel: [], gk: null, bench: [], rot: 5, sheet: null, prop: null, rec: null, ago: 0, recovering: false, update: false };
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function shortNames(list) {                      // prénom + initiale(s) du nom SEULEMENT si nécessaire ; "Lea Ho." ≠ "Léa Ha."
  const o = {}; for (const p of list) { const same = list.filter(q => norm(q.first) === norm(p.first));
    if (same.length < 2) { o[p.id] = p.first; continue; } let k = 1; while (k < 12 && same.some(q => q.id !== p.id && norm(q.last).slice(0, k) === norm(p.last).slice(0, k))) k++;
    o[p.id] = p.first + ' ' + p.last.slice(0, k) + '.'; } return o; }
const fullName = p => (p.first + ' ' + (p.last||'')).trim();
const dn = id => (M && M.names && M.names[id] && M.names[id].s) || (players.find(p => p.id === id) || {}).first || '?';
const fn = id => (M && M.names && M.names[id] && M.names[id].f) || '?';
const fmt = ms => { ms = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(ms / 60)).padStart(2, '0') + ':' + String(ms % 60).padStart(2, '0'); };
const sgn = ms => (ms < -500 ? '−' : '+') + fmt(Math.abs(ms));
const save = () => { if (M) { if(V.previewKey===previewKey() && Array.isArray(V.prop)) M.pendingRotation={key:V.previewKey,pairs:V.prop}; else if(!V.recovering && V.screen==='match' && M.pendingRotation?.key!==previewKey()) delete M.pendingRotation; LS.set('wmm3.cur', M); } }, store = () => { LS.set('wmm3.players', players.filter(p => !p.temporary)); LS.set('wmm2.formats', formats); };
if(M) save();
// ---- alertes ----
let AC; function initAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
function beep() { try { initAudio(); if (!AC) return; [0, .3, .6].forEach(d => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = 880; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(.35, AC.currentTime + d); o.start(AC.currentTime + d); o.stop(AC.currentTime + d + .2); }); } catch (e) {} }
const alertUser = () => { if(!LS.get('wmm3.alerts',true))return; beep(); try { navigator.vibrate && navigator.vibrate([300, 100, 300, 100, 300]); } catch (e) {} };
let wl = null; async function wake() { try { if ('wakeLock' in navigator && M && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } } catch (e) {} }
function unwake() { try { wl && wl.release(); } catch (e) {} wl = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && M && V.screen === 'match') wake(); });
// ---- vues ----
function home() {
  const f = k => { const c = formats[k]; return `<button class="card fmt" data-a=fmt data-v=${k}><b>${k === 'outdoor' ? 'OUTDOOR' : 'INDOOR'}</b><span>${c.slots} joueuses (gardienne incluse) · ${c.periods} × ${c.periodMin} min · pause ${(c.breaks || [c.breakMin]).join(" / ")} min · rotation intelligente</span></button>`; };
  return `<header class="team-home"><img class="team-logo" src="team-logo.webp" alt="Blason Wellington U11G2" width="88" height="88"><div><h1>Wellington U11G2</h1><div class=mu>Match Manager · V3.3.5</div></div></header>
  ${V.update ? `<div class=alert>Mise à jour disponible. <button class="btn ok" data-a=doupdate>Mettre à jour</button></div>` : ''}
  ${M ? `<div class=card><b>Match en cours</b> · ${esc(M.cfg.label)} · ${fmt(E.el(M, Date.now()))}<button class="btn pri w" data-a=resume>▶ Reprendre le match</button></div>` : ''}
  ${f('outdoor')}${f('indoor')}<div class=row><button class=btn data-a=settings>Paramètres</button></div>`;
}
function setupStrategy(c) {
  const key=[V.fmt,V.gk,...V.sel,'|',...V.bench].join(':');
  if(V.strategyKey!==key){V.strategyKey=key;V.manualRot=false;}
  const present=players.filter(p=>V.sel.includes(p.id));const s=E.create(c,present.map(p=>({id:p.id,name:p.id})),V.gk,present.filter(p=>p.id!==V.gk&&!V.bench.includes(p.id)).map(p=>p.id),0);
  if(!V.manualRot) V.rot=E.recommend(s).interval/60000;
  return E.simulate(s, Math.round(V.rot*60000));
}
function setup() {
  const c = formats[V.fmt], pres = players.filter(p => V.sel.includes(p.id)), sn = shortNames(players), fld = pres.filter(p => p.id !== V.gk), need = c.slots - 1, bn = Math.max(0, pres.length - c.slots), ok = V.gk && V.bench.length === bn && pres.length >= 2;
  const strategy=ok?setupStrategy(c):null;
  const card = (p, cls, a, detail = "") => `<button class="pc ${cls}" data-a="${a}"><span class=nm>${esc(sn[p.id])}</span><i>${esc(detail)}</i></button>`;
  return `<div class=hd><button class=ic data-a=home>‹</button><span class=pill>${esc(c.label)}</span></div><h1>Préparer le match</h1>
  <h2>1 · Joueuses présentes</h2><div class=summaryline><span><b>${pres.length} présentes</b> · ${bn} remplaçante(s)${pres.length<c.slots?' · effectif réduit':''}</span><button class="btn compact" data-a=editPresent>${V.editPresent?'Réduire':'Modifier'}</button></div>
  ${V.editPresent?`<div class=g2>${eligible().map(p => card(p, V.sel.includes(p.id) ? 'on' : '', 'tog:' + p.id)).join('')}</div><button class="btn w" data-a=add>+ Ajouter une joueuse</button>`:''}
  <h2>2 · Gardienne fixe</h2>${V.gk&&!V.editGk?`<div class=summaryline><b>🧤 ${esc(sn[V.gk])}</b><button class="btn compact" data-a=editGk>Changer</button></div>`:`<div class=g2>${pres.map(p => card(p, V.gk === p.id ? 'gk' : '', 'gk:' + p.id)).join('')}</div>`}
  <h2>3 · Banc de départ <span class=mu>(${V.bench.length}/${bn})</span></h2><div class=mu>${!V.gk ? 'Choisissez d’abord la gardienne.' : bn ? `Sélectionnez les ${bn} joueuses qui commencent sur le banc. Les autres commencent sur le terrain.` : 'Toutes les joueuses commencent sur le terrain.'}</div><div class=g2 style="margin-top:6px">${V.gk && bn ? fld.map(p => card(p, V.bench.includes(p.id) ? 'on' : '', 'st:' + p.id, V.bench.includes(p.id) ? '✓ Banc' : 'Terrain')).join('') : ''}</div>
  ${ok&&bn?`<h2>4 · Rotation recommandée</h2><div class="card timing"><div class=sw><button class=step data-a=rot data-v=-0.5 aria-label="Diminuer">−</button><strong>${fmt(Math.round(V.rot*60000))}</strong><button class=step data-a=rot data-v=0.5 aria-label="Augmenter">+</button></div><p>Temps de jeu idéal : ${fmt(c.periods*c.periodMin*60000*Math.min(1,need/Math.max(1,fld.length)))} par joueuse de champ.</p><div class=mu>${V.fmt==='indoor'?'Intervalle entre deux groupes, adapté au banc. ':''}Les changements proches d’une pause sont regroupés.${strategy.spread>120000?' Ce rythme peut créer davantage d’écart de temps de jeu.':''}</div></div>`:''}
  <button class="btn pri w" data-a=begin ${ok ? '' : 'disabled'}>Démarrer le match</button>${ok ? '' : '<div class=mu>Choisissez la gardienne et complétez la composition.</div>'}`;
}
function match() {
  const R = E.rep(M, Date.now()), ids = R.order, gp = E.gkProblem(M, Date.now());
  const cardOf = id => { const p = R.P[id]; return `<button class="pc ${id === R.gk ? 'gk' : p.pos === 'bench' ? 'bn' : ''}" data-a="pl:${id}"><span class=nm>${id === R.gk ? '🧤 ' : ''}${esc(dn(id))}</span><b data-k="p:${id}"></b><i data-k="c:${id}"></i></button>`; };
  const fl = ids.filter(i => R.P[i].pos === 'field'), bn = ids.filter(i => R.P[i].pos === 'bench'), out = ids.filter(i => ['out','gone'].includes(R.P[i].pos));
  const rot = rotationHtml();
  return `<div class=hd><span class=pill data-k=phase></span><span class="mu sm" data-k=per></span><button class=ic data-a=menu aria-label=Menu>⋯</button></div>
  <div class=top><div class=ringw><svg viewBox="0 0 160 160"><defs><linearGradient id=g x1=0 y1=0 x2=1 y2=1><stop offset=0 stop-color="#3b7bff"/><stop offset=.55 stop-color="#7c4dff"/><stop offset=1 stop-color="#ff5fa8"/></linearGradient></defs><circle cx=80 cy=80 r=70 class=trk /><circle cx=80 cy=80 r=70 class=prg data-k=ring /></svg><div class=ctr><b data-k=left></b><span class="mu sm">${M.phase==='break'?'pause':'restant'}</span></div></div>
  <div class=info>Prochaine rotation<b class=big data-k=next></b>Match <b data-k=tot></b></div></div>
  <div class=row><button class="btn pri" data-a=run data-k=runbtn></button><button class=btn data-a=manual>⇄ Changement</button></div>
  ${M.phase === 'break' ? '<div class=card>Pause · <b data-k=breakleft></b><span class=mu> · reprise manuelle</span></div>' : ''}${gp ? `<div class=alert>⚠️ ${esc(gp)} <button class="btn no" data-a=gkmenu>Résoudre</button></div>` : ''}<div id=rotation>${rot}</div>${V.newTiming?`<div class=card><div class=mu>Effectif modifié — nouveau rythme conseillé : <b>${fmt(V.newTiming)}</b></div><button class="btn w" data-a=applyTiming>Appliquer</button></div>`:''}
  <h2>Sur le terrain (${R.fieldCount}/${M.cfg.slots})</h2><div class=g4>${fl.map(cardOf).join('')}</div>
  ${bn.length ? `<h2>Banc</h2><div class=g4>${bn.map(cardOf).join('')}</div>` : '<p class=mu>Aucune remplaçante.</p>'}
  ${out.length ? `<h2>Indisponibles</h2><div class=g4>${out.map(i => `<button class="pc out" data-a="pl:${i}"><span class=nm>${esc(dn(i))}</span><i>${fmt(R.P[i].play)} · ${R.P[i].pos==='gone'?'sortie définitive':'indisponible'}</i></button>`).join('')}</div>` : ''}`;
}
function result() {
  const r = V.rec, mx = Math.max(...r.rows.map(x => x.play), 1);
  return `<h1>Bilan du match</h1><div class=mu>${esc(new Date(r.date).toLocaleString('fr-BE'))} · ${esc(r.fmt)} · durée jouée ${fmt(r.duration)}</div>
  <div class=card><b>Écart global : ${fmt(r.spread)}</b> <span class=mu>(joueuses comparables, ajusté à la disponibilité)</span><br><span class="mu sm">Écart brut des joueuses présentes tout le match : ${fmt(r.rawSpread)}.</span></div>
  ${r.rows.map(x => `<div class=card style="padding:12px"><div class=sw style="border:0;padding:0"><b>${esc(x.name)}${x.wasGk ? ' 🧤' : ''}${x.out ? ' (indisponible)' : ''}</b><span><b>${fmt(x.play)}</b></span></div><div class=bar><i style="width:${x.play / mx * 100}%"></i></div>
  <div class="mu sm">champ ${fmt(x.champMs)}${x.gkMs ? ' · gardienne ' + fmt(x.gkMs) : ''} · banc ${fmt(x.bench)} · ${x.subs} chgt${x.diff == null ? '' : ' · cible ' + fmt(x.target) + ' · écart ' + sgn(x.diff)}</div></div>`).join('')}
  <p class=mu>Bilan temporaire : il disparaît au retour à l’accueil.</p><button class="btn pri w" data-a=home>Terminer</button>`;
}
function settings() {
  const f = formats[V.fmt], num = (k, l, step) => `<div class=sw><b>${l}</b><button class=step data-a=fp data-v="${k}:-1">−</button><span style="min-width:28px;text-align:center">${f[k]}</span><button class=step data-a=fp data-v="${k}:1">+</button></div>`;
  return `<div class=hd><button class=ic data-a=home>‹</button></div><h1>Paramètres</h1>
  <h2>Effectif <span class=mu>(local, jamais envoyé)</span></h2><div class=card>${players.map(p => `<div class=sw><b>${esc(fullName(p))}</b><button class=step data-a="ren:${p.id}">✎</button><button class=step data-a="del:${p.id}">🗑</button></div>`).join('') || '<span class=mu>Aucune joueuse.</span>'}
  <button class="btn w" data-a=add>+ Ajouter une joueuse</button></div>
  <h2>Règles — ${esc(f.label)}</h2><div class=row><button class=btn data-a=fmtset data-v=outdoor>Outdoor</button><button class=btn data-a=fmtset data-v=indoor>Indoor</button></div>
  <div class=card>${V.fmt === 'indoor' ? '<p>6 joueuses · 4 × 10 min · pauses 1 / 3 / 1 min</p>' : num('slots', 'Joueuses sur le terrain (gardienne incl.)')}${V.fmt === 'indoor' ? '' : num('periods', 'Nombre de périodes')}${V.fmt === 'indoor' ? '' : num('periodMin', 'Durée d\'une période (min)')}${V.fmt === 'indoor' ? '' : num('breakMin', 'Pause entre périodes (min)')}${num('rotMin', 'Intervalle de rotation visé (min)')}<button class="btn w" data-a=resetFmt>Revenir aux valeurs par défaut</button>
  <p class="mu sm">Paramètres sportifs définis pour l’équipe. L’indoor conserve les 4 × 10 min et les pauses 1 / 3 / 1 min.</p></div>
  <h2>Données</h2><div class=card><button class="btn w" data-a=alerts>Alertes sonores et vibrations : ${LS.get('wmm3.alerts',true)?'activées':'désactivées'}</button><button class="btn w" data-a=testSound>Tester les alertes</button>
  <p class="mu sm">${HTTP ? 'Mode installable : mode hors ligne actif après le premier chargement.' : 'Ouvert depuis un fichier local : mode hors ligne/installation (PWA) désactivé, le reste fonctionne.'}</p></div>`;
}
// ---- feuilles ----
function sheetHtml() {
  const S = V.sheet; if (!S) return ''; const now = Date.now(); let h = ''; const bdc = S.t === 'gap' ? '' : 'data-a=close', btn = (a, t, c = '') => `<button class="btn w ${c}" data-a="${a}">${t}</button>`;
  const agoRow = `<div class=sw><b>Heure du changement : ${V.ago ? 'il y a ' + V.ago + ' min' : 'maintenant'}</b><button class=step data-a=ago data-v=-1>−</button><button class=step data-a=ago data-v=1>+</button></div>`;
  if (['pl', 'manual', 'gk'].includes(S.t) && !M) return '';
  const R = M && S.t !== 'overwrite' ? E.rep(M, now) : null;
  if (S.t === 'pl') { const p = R.P[S.id], isGk = S.id === R.gk, tg = E.targets(M, now)[S.id], l = p;
    h = `<h2 style="margin:0">${esc(fn(S.id))}${isGk ? ' 🧤' : ''}</h2><div class="mu sm">jeu ${fmt(l.play)} (champ ${fmt(l.play - l.gk)}${l.gk ? ', gardienne ' + fmt(l.gk) : ''}) · banc ${fmt(l.bench)} · ${l.subs} chgt · ${p.pos === 'field' ? 'sur le terrain' : p.pos === 'bench' ? 'attente' : 'état'} depuis ${fmt(R.t - l.chg)}${tg != null ? ' · cible ' + fmt(tg) + ' · écart ' + sgn((l.play - l.gk) - tg) : ''}</div>${agoRow}`;
    if (isGk) h += btn('gkmenu', 'Remplacer la gardienne…');
    else if (p.pos === 'field') h += `<h2>Sort pour…</h2>${ids(R, 'bench').map(x => btn(`do:sub:${S.id}:${x}`, esc(dn(x)) + ` <span class=mu>(${fmt(R.P[x].play)})</span>`)).join('') || '<div class=mu>Aucune remplaçante.</div>'}${btn('do:out:' + S.id, 'Blessée / indisponible', 'no')}${btn('do:gone:' + S.id, 'Sortie définitive')}${btn('do:gk:' + S.id, 'Devient gardienne (échange)')}`;
    else if (p.pos === 'bench') h += `<h2>Entre à la place de…</h2>${R.fieldCount < M.cfg.slots ? btn('do:enter:' + S.id, 'Place libre', 'ok') : ''}${ids(R, 'field').filter(x => x !== R.gk).map(x => btn(`do:sub:${x}:${S.id}`, esc(dn(x)))).join('')}${btn('do:out:' + S.id, 'Blessée / indisponible', 'no')}${btn('do:gone:' + S.id, 'Sortie définitive')}${btn('do:gk:' + S.id, 'Devient gardienne')}`;
    else if(p.pos==='out') h += btn('do:back:' + S.id, 'Remettre sur le banc', 'ok')+btn('do:gone:' + S.id,'Sortie définitive');else h+='<p>Sortie définitive enregistrée.</p>'; }
  if (S.t === 'rotationPick') {
    const pair = V.prop?.[S.i];
    const choices = pair && S.key === V.previewKey ? rotationChoices(R,S.i,S.side) : [];
    h = `<h2 style="margin:0">${S.side==='out'?'Qui sort du terrain ?':'Qui entre sur le terrain ?'}</h2><p class=mu>La rotation reste à valider.</p>${choices.map(x=>btn('rpick:'+encodeURIComponent(x),esc(dn(x))+(pair[S.side]===x?' ✓':''),pair[S.side]===x?'ok':'')).join('') || '<p>Cette proposition a changé.</p>'}${btn('close','Fermer')}`;
  }
  if (S.t === 'manual') h = `<h2 style="margin:0">Changement manuel</h2>${agoRow}` + (S.out ? `<h2>${esc(dn(S.out))} sort — qui entre ?</h2>${ids(R, 'bench').map(x => btn(`do:sub:${S.out}:${x}`, esc(dn(x)))).join('') || '<div class=mu>Aucune remplaçante.</div>'}` : `<h2>Qui sort ?</h2><div class=g2>${ids(R, 'field').filter(x => x !== R.gk).map(x => `<button class=pc data-a="mo:${x}"><span class=nm>${esc(dn(x))}</span></button>`).join('')}</div>`);
  if (S.t === 'gk') h = `<h2 style="margin:0">Gardienne</h2><div class=mu>La nouvelle gardienne prend le poste ; l'ancienne ${R.gk ? 'reste disponible comme joueuse de champ (échange)' : 'est indisponible'}.</div>${agoRow}
    ${R.gk ? btn('gkinj', 'Gardienne blessée / part : la remplacer', 'no') : ''}<h2>Nouvelle gardienne</h2>${R.order.filter(x => x !== R.gk && !['out','gone'].includes(R.P[x].pos)).map(x => btn(`do:${S.inj ? 'gkinj' : 'gk'}:${x}`, esc(dn(x)))).join('')}`;
  if (S.t === 'menu') h = `<h2 style="margin:0">Menu</h2><div class=sw><b>Rythme ${fmt(M.cfg.rotMin*60000)}</b><button class=step data-a=mrot data-v=-0.5>−</button><button class=step data-a=mrot data-v=0.5>+</button></div>
    ${btn('add', '+ Ajouter une joueuse')}${btn('whistle', '🏁 Fin de période au coup de sifflet')}${btn('gkmenu', '🧤 Changer de gardienne')}${btn('clockfix', '⏱ Corriger le temps écoulé')}${btn('undo', '↩ Annuler le dernier événement' + (M.events.length ? ` (${esc(M.events[M.events.length - 1].type)})` : ''))}
    ${eligible().filter(p => !M.names[p.id]).map(p => btn('late:' + p.id, 'Arrivée tardive : ' + esc(fullName(p)))).join('')}${btn('testSound', '🔊 Test son / vibration')}${btn('endask', 'Terminer le match', 'no')}`;
  if (S.t === 'end') h = `<h2 style="margin:0">Terminer le match ?</h2><p>Le bilan sera calculé sur la durée réellement jouée (${fmt(E.el(M, now))}).</p><div class=row>${btn('endok', 'Terminer', 'no')}${btn('close', 'Annuler')}</div>`;
  if (S.t === 'gap') h = `<h2 style="margin:0">Match retrouvé</h2><p>Le chrono tournait quand la page s'est fermée, il y a <b>${fmt(now - (M.seen || now))}</b>. Que s'est-il passé ? <span class=mu>(rien ne bouge avant votre réponse)</span></p>${btn('gapkeep', 'Le match a continué : garder le chrono', 'ok')}${btn('gappause', 'Mettre en pause à l\'instant de la fermeture', 'wa')}${btn('clockfix', 'Saisir le temps de match exact')}`;
  if (S.t === 'overwrite') h = `<h2 style="margin:0">Un match est déjà en cours</h2><p>Créer un nouveau match effacerait le match en cours.</p>${btn('resume', 'Reprendre le match en cours', 'ok')}${btn('discard', 'Abandonner l\'ancien match et en créer un', 'no')}${btn('close', 'Annuler')}`;
  if (S.t === 'add') h = `<h2>Ajouter une joueuse</h2><label>Prénom et initiales si nécessaire<input id=playerName maxlength=60 autocomplete=off style="width:100%;padding:12px;font:inherit"></label><p><label><input id=permanent type=checkbox checked> Conserver dans l’effectif ${esc(V.fmt)}</label></p>${btn('addsave','Ajouter','pri')}${btn('close','Annuler')}`;
  return `<div class=bd ${bdc}></div><div class=sh>${h}</div>`;
}
const ids = (R, pos) => R.order.filter(i => R.P[i].pos === pos);
// ---- rendu ----
function render() { try { if (M && V.screen === 'match' && !V.recovering) syncPreview(Date.now()); $('#app').innerHTML = ({ home, setup, match, result, settings })[V.screen](); sheet(); upd(); window.__wmm_ok = true; } catch (e) { console.error(e); wmmFatal(e.message); } }
function sheet() { $('#sheet').innerHTML = sheetHtml(); $('#sheet').style.pointerEvents = V.sheet ? 'auto' : 'none'; }
function upd() {
  if (V.screen !== 'match' || !M) return; const now = Date.now(), t = E.el(M, now), pm = M.cfg.periodMin * 6e4, pi = Math.min(M.period, M.cfg.periods - 1), pt = t - (M.period >= M.cfg.periods ? pi : M.period) * 0 - (pi ? M.ends[pi - 1] || 0 : 0);
  const set = (k, v) => { const e = document.querySelector(`[data-k="${k}"]`); if (e && e.textContent !== v) e.textContent = v; };
  const R = E.rep(M, now), sm = E.summary(M, now), tg = E.targets(M, now), bench = E.hasBench(M, now), rem = E.total(M) - t;
  set('breakleft', fmt(E.breakLeft(M, now)));
  set('left', fmt(M.phase==='break'?E.breakLeft(M,now):pm-pt)); set('per', `Période ${pi + 1}/${M.cfg.periods}`); set('tot', fmt(t) + ' / ' + fmt(E.total(M)));
  set('next', !bench ? 'Aucune rotation nécessaire' : M.nextDue>=E.total(M) ? '—' : t>M.nextDue ? '+'+fmt(t-M.nextDue) : M.phase!=='break' && t<M.nextDue && M.nextDue === (M.ends[M.period-1]||0)+pm ? 'À la pause' : fmt(Math.max(0, M.nextDue - t)));
  const nx = document.querySelector('[data-k=next]'); if (nx) { nx.style.fontSize = bench ? '' : '15px'; nx.classList.toggle('rotation-overdue',bench && M.nextDue<E.total(M) && t>=M.nextDue); }
  const phase = M.phase==='break' ? (E.breakLeft(M,now)===0?'resume':M.period===Math.ceil(M.cfg.periods/2)?'half':'break') : M.phase;
  set('phase', {ready:'Prêt',play:'● En jeu',paused:'Ⅱ En pause',break:'◷ Interquart',half:'◷ Mi-temps',resume:'▶ Prêt à reprendre',done:'Terminé'}[phase]||'');
  const badge=document.querySelector('[data-k=phase]'); if(badge)badge.dataset.status=phase;
  set('runbtn', M.running ? '⏸ Pause' : M.phase === 'ready' ? '▶ Démarrer' : M.phase === 'break' ? `▶ Période ${pi + 1}` : '▶ Reprendre'); set('spread', fmt(sm.spread));
  const r = document.querySelector('[data-k=ring]'); if (r) r.style.strokeDashoffset = 440 * (M.phase==='break'?1-E.breakLeft(M,now)/Math.max(1,M.breakDuration):Math.min(1,Math.max(0,pt/pm)));
  const dm = {}; sm.rows.forEach(x => { dm[x.id] = x.diff; });
  for (const id of R.order) { const p = R.P[id]; set('p:' + id, p.pos === 'bench' ? '⏳ ' + fmt(R.t - p.chg) : fmt(p.play));
    set('c:' + id, p.pos === 'bench' ? 'jeu ' + fmt(p.play) : (dm[id] == null ? '' : sgn(dm[id]) + ' · ') + '▶' + fmt(R.t - p.chg)); }
}
// ---- actions ----
const closeAll = () => { V.sheet = null; V.ago = 0; };
function afterEdit(rosterChanged=false) { const now=Date.now();E.replan(M, now);if(rosterChanged){const r=E.recommend(M,now);V.newTiming=E.hasBench(M,now)&&Math.abs(r.interval-M.cfg.rotMin*60000)>=30000?r.interval:null;} V.prop = null; V.previewKey = null; save(); closeAll(); }
function finish() { const r = E.summary(M, Date.now()), rec = Object.assign(r, { date: Date.now(), fmt: M.cfg.label, cfg: M.cfg }); M = null; removeLocal('wmm3.cur'); store(); unwake(); V.rec = rec; V.screen = 'result'; V.prop = null; V.sheet = null; V.newTiming=null; V.recovering = false; }
function autoStart() { const fld = V.sel.filter(id => id !== V.gk); const n = Math.max(0, fld.length - (formats[V.fmt].slots - 1)); V.bench = V.gk ? V.bench.filter(id => fld.includes(id)).slice(0,n) : []; }
function doEvent(k, x, y) { const now = Date.now(), t = V.ago ? Math.max(0, E.el(M, now) - V.ago * 6e4) : undefined; let ok = false;
  if (k === 'sub') ok = E.sub(M, now, x, y, t); if (k === 'enter') ok = E.enter(M, now, x, t); if (k === 'out') ok = E.setOut(M, now, x, t); if(k==='gone')ok=E.setGone(M,now,x,t); if (k === 'back') ok = E.back(M, now, x, t); if (k === 'gk') ok = E.setGk(M, now, x, t); if (k === 'gkinj') ok = E.replaceInjuredGk(M, now, x, t);
  if (!ok) { toast('Changement impossible ou incohérent : rien n\'a été enregistré.'); setTimeout(() => { const e = $('#toast'); e && e.remove(); }, 3000); return; } afterEdit(['out','gone','back','gkinj','gk'].includes(k)); }
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const [a, ...r] = el.dataset.a.split(':'), v = el.dataset.v, id = r[0], now = Date.now(), c = formats[V.fmt];
  try { LS.get('wmm3.alerts',true)&&navigator.vibrate && navigator.vibrate(8); } catch (e) {}
  if(M&&V.screen==='match'&&M.running){const state=E.tick(M,now);if(state==='end'){finish();render();return;}if(state==='periodEnd'){save();render();return;}}
  if (pwaActivating && !M && V.screen==='home' && a==='fmt') { toast('Mise à jour en cours…'); return; }
  const A = {
    home: () => { if(V.screen!=='settings'&&V.screen!=='home'&&M){save();}  V.rec = null; V.prop = null; if(!M)players = players.filter(p=>!p.temporary); unwake(); V.screen = 'home'; }, settings: () => { V.screen = 'settings'; }, close: closeAll,
    fmt: () => { if (M) { V.sheet = { t: 'overwrite' }; V.pendFmt = v; return; } newMatch(v); }, discard: () => { M = null; removeLocal('wmm3.cur'); V.sheet = null; newMatch(V.pendFmt); },
    tog: () => { V.sel = V.sel.includes(id) ? V.sel.filter(x => x !== id) : [...V.sel, id]; if (!V.sel.includes(V.gk)) {V.gk=null;V.editGk=true;} autoStart(); },
    editPresent:()=>{V.editPresent=!V.editPresent;},editGk:()=>{V.editGk=!V.editGk;},gk: () => { V.gk = id; V.editPresent=false;V.editGk=false;autoStart(); }, st: () => { if (!V.gk || id === V.gk || !V.sel.includes(id)) return; const n = Math.max(0, V.sel.length - c.slots); if (V.bench.includes(id)) V.bench = V.bench.filter(x => x !== id); else if (V.bench.length < n) V.bench.push(id); },
    rot: () => { V.manualRot=true; V.rot = Math.max(1, Math.min(10, V.rot + +v)); },
    begin: () => { if (!V.gk || !V.sel.includes(V.gk) || V.sel.length < 2 || V.bench.length !== Math.max(0,V.sel.length-c.slots)) return; initAudio(); const pr = players.filter(p => V.sel.includes(p.id)), cfg = Object.assign({}, c, { rotMin: V.rot }), sn = shortNames(players);
      M = E.create(cfg, pr.map(p => ({ id: p.id, name: fullName(p) })), V.gk, pr.filter(p => p.id !== V.gk && !V.bench.includes(p.id)).map(p => p.id), now); M.names = {}; players.forEach(p => { if (V.sel.includes(p.id) || true) M.names[p.id] = { s: sn[p.id], f: fullName(p), in: V.sel.includes(p.id) }; });
      Object.keys(M.names).forEach(k => { if (!V.sel.includes(k)) delete M.names[k]; }); M.allNames = sn; save(); V.screen = 'match'; V.prop = null; V.previewKey = null; E.replan(M,now); E.start(M,now); save(); wake(); },
    resume: () => { initAudio(); V.sheet = null; V.screen = 'match'; V.fmt = M.cfg.label.toLowerCase(); V.prop = null; V.previewKey = null; if(M.running){const r=E.tick(M,now);if(r==='end'){finish();return;}save();} wake(); },
    gapkeep: () => { V.recovering = false; closeAll(); }, gappause: () => { E.pause(M, M.seen); V.recovering = false; closeAll(); save(); },
    clockfix: () => { const x = prompt('Temps de match écoulé (mm:ss ou minutes) :', fmt(E.el(M, now))); if (x == null) return 1; const m = x.split(':'), ms = m.length > 1 ? (+m[0] * 60 + +m[1]) * 1000 : +m[0] * 6e4;
      if (!isFinite(ms) || ms < 0) { toast('Valeur invalide'); return; } if(E.setClock(M,now,ms)===null){toast('Correction incompatible avec le journal existant.');return 1;} V.recovering = false; closeAll(); save(); },
    run: () => { initAudio(); if (M.running) E.pause(M, now); else E.start(M, now); wake(); save(); },       // toujours possible, même avec une rotation proposée
    whistle: () => { const x = E.endPeriodNow(M, now); closeAll(); if (x === 'end') return finishNow(); save(); },
    pl: () => { V.sheet = { t: 'pl', id }; }, manual: () => { V.sheet = { t: 'manual', out: null }; }, mo: () => { V.sheet = { t: 'manual', out: id }; }, menu: () => { V.sheet = { t: 'menu' }; },
    gkmenu: () => { V.sheet = { t: 'gk' }; }, gkinj: () => { V.sheet = { t: 'gk', inj: true }; }, ago: () => { V.ago = Math.max(0, Math.min(60, V.ago + +v)); },
    do: () => { doEvent(r[0], r[1], r[2]); }, late: () => { const p = players.find(x => x.id === id), sn = M.allNames || shortNames(players); if (E.addLate(M, now, { id, name: fullName(p) }, V.ago ? Math.max(0, E.el(M, now) - V.ago * 6e4) : undefined)) { M.names[id] = { s: sn[id], f: fullName(p) }; afterEdit(true); } },
    undo: () => { const e=E.undo(M);if(e?.type==='late')delete M.names[e.id];afterEdit(true); }, applyTiming:()=>{if(V.newTiming){M.cfg.rotMin=V.newTiming/60000;V.newTiming=null;afterEdit();}}, mrot: () => { M.cfg.rotMin = Math.max(1,Math.min(10,M.cfg.rotMin + +v));V.newTiming=null;E.replan(M, now); save(); },
    alerts:()=>{LS.set('wmm3.alerts',!LS.get('wmm3.alerts',true));},
    testSound: () => { initAudio(); beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} toast(AC ? '🔊 Son lancé (si rien : volume / mode silencieux).' : 'Audio non disponible sur ce navigateur — les alertes visuelles restent actives.'); setTimeout(() => { const t = $('#toast'); t && t.remove(); }, 3000); },
    endask: () => { V.sheet = { t: 'end' }; }, endok: () => finishNow(),
    r1: () => { if (!M || M.phase === 'done' || V.recovering || !V.prop?.length) return; const i = +id, p = V.prop[i]; if (!p || !E.apply(M, now, p)) { toast('Ce changement n\'est plus valable : ignoré.'); return; } V.prop.splice(i,1); if(V.prop.length){V.previewKey=previewKey();save();}else finalizeProp(now); },    // revalidé à l'instant du clic
    rall: () => { if (!M || M.phase === 'done' || V.recovering || !V.prop?.length) return; if(!E.applyBatch(M,now,V.prop)){toast('Changements devenus impossibles : aucun changement enregistré.');return;} V.prop=[];finalizeProp(now); },
    rpost: () => { M.nextDue = Math.min(E.total(M),(M.ends[M.period-1]||0)+M.cfg.periodMin*60000,E.el(M, now) + 6e4); V.previewKey=previewKey(); save(); },
    redit: () => { const i=+id, side=r[1]; if(!M||!V.prop?.[i]||!['out','inn'].includes(side)||!V.prop[i][side])return; V.sheet={t:'rotationPick',i,side,key:V.previewKey}; },
    rpick: () => { const S=V.sheet; if(!M||S?.t!=='rotationPick')return; syncPreview(now); if(S.key===V.previewKey) editRotation(E.rep(M,now),S.i,S.side,decodeURIComponent(id)); closeAll(); },
    ren: () => { const p = players.find(x => x.id === id), n = prompt('Prénom ; Nom', p.first + ';' + p.last); if (n) { const [f, ...l] = n.split(';'); p.first = f.trim(); p.last = l.join(';').trim(); store(); } },
    del: () => { if (confirm('Supprimer cette joueuse ?')) { players = players.filter(x => x.id !== id); V.sel = V.sel.filter(x => x !== id); store(); } },
    add: () => { V.sheet = { t:'add' }; }, addsave: addPlayer,
    fmtset: () => { V.fmt = v; }, fp: () => { const [k, d] = v.split(':'); formats[V.fmt][k] = Math.max(k === 'breakMin' ? 0 : 1, formats[V.fmt][k] + +d); store(); },
    resetFmt: () => { if (confirm('Rétablir les valeurs par défaut ?')) { formats[V.fmt] = Object.assign({}, E.FORMATS[V.fmt]); store(); } },
    doupdate: () => { if (M) { toast('Mise à jour disponible après la fin du match.'); return 1; } pwaApply(); return 1; }
  };
  const keep = (A[a] || (() => {}))(); if (keep !== 1) render(); if(V.screen==='home') pwaInspect();
});
function newMatch(k) { V.fmt = k; V.rot = formats[k].rotMin; V.strategyKey=null; V.sel = eligible().map(p => p.id); V.gk = null; V.bench = []; V.editPresent=true;V.editGk=true;V.breakAlert=null;V.alertKey=null;V.screen = 'setup'; V.sheet = null; V.newTiming=null; autoStart(); }
function finalizeProp(now) { E.replan(M, now); V.prop = null; V.previewKey = null; save(); }
function finishNow() { finish(); render(); }

function addPlayer() {
  const name = ($('#playerName').value || '').trim(); if (players.some(p=>norm(p.first)===norm(name))){toast('Ce prénom existe déjà. Ajoutez une initiale si nécessaire.');return 1;} if (!name) { toast('Saisissez un prénom.'); return 1; }
  const permanent = $('#permanent').checked;
  const id = 'p' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const p = {id, first:name, last:'', formats:[M ? M.cfg.label.toLowerCase() : V.fmt], temporary:!permanent};
  if (M && !E.addLate(M,Date.now(),{id,name})) { toast('Ajout impossible'); return 1; }
  players.push(p); V.sel.push(id); store();
  if (M) { M.names[id] = {s:name,f:name}; afterEdit(true); }
  else { autoStart(); closeAll(); }
}
function previewKey() { return M.seq+':'+M.events.length+':'+M.nextDue; }
function syncPreview(now) {
  if (V.recovering) return;
  const key = previewKey();
  if (key !== V.previewKey) { V.prop = M.pendingRotation?.key===key ? M.pendingRotation.pairs.map(p=>({...p})) : E.preview(M,now); V.previewKey = key; }
  // Revalider les paires restantes après une validation partielle.
  const R = E.rep(M,now);
  V.prop = (V.prop || []).filter(r => R.P[r.inn]?.pos === 'bench' && (!r.out || (R.P[r.out]?.pos === 'field' && r.out !== R.gk)));
}
function rotationChoices(R,i,side) {
  if(!V.prop?.[i]||!['out','inn'].includes(side)||!V.prop[i][side])return [];
  return ids(R,side==='out'?'field':'bench').filter(x=>x!==R.gk);
}
function editRotation(R,i,side,x) {
  if(!rotationChoices(R,i,side).includes(x))return false;
  const old=V.prop[i][side], other=V.prop.findIndex((p,j)=>j!==i&&p[side]===x);
  if(other>=0)V.prop[other]={...V.prop[other],[side]:old};
  V.prop[i]={...V.prop[i],[side]:x};save();return true;
}
function rotationHtml() {
  if (!M || V.recovering || !E.hasBench(M,Date.now()) || M.nextDue>=E.total(M)) return '';
  const due=E.el(M,Date.now())>=M.nextDue, warn=M.running&&M.nextDue-E.el(M,Date.now())<=30000, n=V.prop?.length||0;
  const line=(r,i,side)=>`<button class="rotation-person ${side==='out'?'leaving':'entering'}" data-a="redit:${i}:${side}" ${!r[side]?'disabled':''}><span class=rotation-icon aria-hidden=true>${side==='out'?'↓':'↑'}</span><span class=rotation-name><small>${side==='out'?'SORT DU TERRAIN':'ENTRE SUR LE TERRAIN'}</small><strong>${r[side]?esc(dn(r[side])):'Place libre'}</strong></span>${r[side]?'<span class=rotation-chevron aria-hidden=true>⌄</span>':''}</button>`;
  return `<section class=rot style="animation:${due||warn?'':'none'}"><b>${due?'🔔 ROTATION À VALIDER':warn?'🔔 PRÉPAREZ LE CHANGEMENT':'PROCHAINE ROTATION'}</b><div class="mu sm">${due?'En attente de validation · aucune substitution automatique':'Validez quand les joueuses sont prêtes'}</div><div class=rotation-list>${(V.prop||[]).map((r,i)=>`<article class=rotation-pair><div class=rotation-pair-head><span>CHANGEMENT ${i+1}</span><button class=rotation-single data-a="r1:${i}">Valider ✓</button></div>${line(r,i,'out')}${line(r,i,'inn')}</article>`).join('')}</div>${n?'<div class="mu sm rotation-hint">Touchez un prénom pour le modifier.</div>':'<div class=mu>Aucun échange utile à cette échéance.</div>'}<div class=row><button class="btn ok" data-a=rall ${n?'':'disabled'}>Effectuer ${n===1?'le changement':n?'les '+n+' changements':'les changements'}</button><button class="btn wa" data-a=rpost>Reporter</button></div></section>`;
}
function refreshRotation(now) {
  syncPreview(now);
  const delta = M.nextDue - E.el(M,now);
  const alertKey = M.nextDue + ':' + (delta <= 0 ? 'due' : 'warn');
  if (V.prop?.length && M.running && delta <= 30000 && V.alertKey !== alertKey) { V.alertKey = alertKey; alertUser(); }
  const el = $('#rotation'), html = rotationHtml(); if (el && V.rotHtml !== html) { el.innerHTML = html; V.rotHtml = html; }
  if (E.due(M,now) && !V.prop?.length) { M.nextDue=E.schedule(M).find(x=>x>E.el(M,now)+1000)??E.total(M); V.previewKey = null; save(); }
}

// ---- boucle ----
let lastSave = 0;
setInterval(() => {
  if (!M || V.screen !== 'match' || V.recovering) return;              // rien d'automatique tant que le coach n'a pas confirmé la récupération
  const now = Date.now(), r = E.tick(M, now);
  if(M.phase==='break'&&E.breakLeft(M,now)===0&&V.breakAlert!==M.period){V.breakAlert=M.period;alertUser();} if (r) { alertUser(); if (r === 'end') { finish(); return render(); } save(); render(); }
  refreshRotation(now);
  upd(); if (now - lastSave > 3000) { lastSave = now; save(); }
}, 250);
window.addEventListener('pagehide', () => { if (M) { if (!V.recovering) M.seen = Date.now(); save(); } });
// ---- Mise à jour PWA : activation uniquement à l'accueil, hors match ----
let pwaRegistration=null, pwaReloadPending=false, pwaActivating=false, pwaLastCheck=0;
function pwaSafe() {
  return !M && V.screen==='home' && !document.hidden && !LS.get('wmm3.cur',null) && !LS.get('wmm2.cur',null);
}
function pwaApply() {
  if (!pwaSafe()) return;
  if (pwaReloadPending) { pwaActivating=true; location.reload(); return; }
  if (!pwaRegistration?.waiting || pwaActivating) return;
  pwaActivating=true;
  pwaRegistration.waiting.postMessage({type:'SKIP'});
  // Si le navigateur refuse ou retarde l'activation, autoriser une nouvelle tentative.
  setTimeout(()=>{if(!pwaReloadPending)pwaActivating=false;},10000);
}
function pwaInspect() {
  V.update=!!pwaRegistration?.waiting || pwaReloadPending;
  pwaApply();
}
function pwaCheck(force=false) {
  pwaInspect();
  if (!pwaRegistration || document.hidden || !navigator.onLine) return;
  if (!force && Date.now()-pwaLastCheck<30000) return;
  pwaLastCheck=Date.now();
  pwaRegistration.update().then(pwaInspect).catch(()=>{});
}
if (HTTP && 'serviceWorker' in navigator) {
  let hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if (!hadController) { hadController=true; return; }
    pwaReloadPending=true; V.update=true; pwaActivating=false; pwaApply();
  });
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
    pwaRegistration=reg;
    function watch(worker) { if(worker) worker.addEventListener('statechange',pwaInspect); }
    watch(reg.installing); reg.addEventListener('updatefound',()=>watch(reg.installing));
    pwaCheck(true);
  }).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pwaCheck(true);});
  window.addEventListener('pageshow',()=>pwaCheck(true));
  window.addEventListener('online',()=>pwaCheck(true));
  window.addEventListener('storage',e=>{if(e.key==='wmm3.cur'||e.key==='wmm2.cur')pwaInspect();});
  setInterval(()=>pwaCheck(),60000);
}

render();
