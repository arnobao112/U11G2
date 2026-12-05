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
if (M && M.cfg.label === 'Indoor') M.cfg = {...M.cfg, slots:6, periods:4, periodMin:10, breaks:[1,3,1]};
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
const fullName = p => p.first + ' ' + p.last;
const dn = id => (M && M.names && M.names[id] && M.names[id].s) || (players.find(p => p.id === id) || {}).first || '?';
const fn = id => (M && M.names && M.names[id] && M.names[id].f) || '?';
const fmt = ms => { ms = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(ms / 60)).padStart(2, '0') + ':' + String(ms % 60).padStart(2, '0'); };
const sgn = ms => (ms < -500 ? '−' : '+') + fmt(Math.abs(ms));
const save = () => { if (M) LS.set('wmm3.cur', M); }, store = () => { LS.set('wmm3.players', players.filter(p => !p.temporary)); LS.set('wmm2.formats', formats); };
if(M) save();
// ---- alertes ----
let AC; function initAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
function beep() { try { initAudio(); if (!AC) return; [0, .3, .6].forEach(d => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = 880; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(.35, AC.currentTime + d); o.start(AC.currentTime + d); o.stop(AC.currentTime + d + .2); }); } catch (e) {} }
const alertUser = () => { beep(); try { navigator.vibrate && navigator.vibrate([300, 100, 300, 100, 300]); } catch (e) {} };
let wl = null; async function wake() { try { if ('wakeLock' in navigator && M && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } } catch (e) {} }
function unwake() { try { wl && wl.release(); } catch (e) {} wl = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && M && V.screen === 'match') wake(); });
// ---- vues ----
function home() {
  const f = k => { const c = formats[k]; return `<button class="card fmt" data-a=fmt data-v=${k}><b>${k === 'outdoor' ? 'OUTDOOR' : 'INDOOR'}</b><span>${c.slots} joueuses (gardienne incluse) · ${c.periods} × ${c.periodMin} min · pause ${(c.breaks || [c.breakMin]).join(" / ")} min · rotation visée ${c.rotMin} min</span></button>`; };
  return `<h1>Wellington U11G2 – Match Manager</h1><div class=mu>Temps de jeu équitable</div>
  ${V.update ? `<div class=alert>Mise à jour disponible. <button class="btn ok" data-a=doupdate>Mettre à jour</button></div>` : ''}
  ${M ? `<div class=card><b>Match en cours</b> · ${esc(M.cfg.label)} · ${fmt(E.el(M, Date.now()))}<button class="btn pri w" data-a=resume>▶ Reprendre le match</button></div>` : ''}
  ${f('outdoor')}${f('indoor')}<div class=row><button class=btn data-a=settings>Paramètres</button></div>`;
}
function setup() {
  const c = formats[V.fmt], pres = players.filter(p => V.sel.includes(p.id)), sn = shortNames(players), fld = pres.filter(p => p.id !== V.gk), need = c.slots - 1, bn = Math.max(0, fld.length - need), ok = V.gk && V.bench.length === bn && pres.length >= 2;
  const card = (p, cls, a, detail = fullName(p)) => `<button class="pc ${cls}" data-a="${a}"><span class=nm>${esc(sn[p.id])}</span><i>${esc(detail)}</i></button>`;
  return `<div class=hd><button class=ic data-a=home>‹</button><span class=pill>${esc(c.label)}</span></div><h1>Préparer le match</h1>
  <h2>1 · Joueuses présentes</h2><div class=g2>${eligible().map(p => card(p, V.sel.includes(p.id) ? 'on' : '', 'tog:' + p.id)).join('')}</div>
  <div class=card>${pres.length} présentes · ${Math.min(c.slots, pres.length)} sur le terrain · ${bn} remplaçante(s)${pres.length < 6 ? '<br><b style="color:#d92d3f">Règlement : minimum 6 joueuses</b>' : ''}</div>
  <button class="btn w" data-a=add>+ Ajouter une joueuse</button><h2>2 · Gardienne fixe</h2><div class=g2>${pres.map(p => card(p, V.gk === p.id ? 'gk' : '', 'gk:' + p.id)).join('')}</div>
  <h2>3 · Banc de départ <span class=mu>(${V.bench.length}/${bn})</span></h2><div class=mu>${!V.gk ? 'Choisissez d’abord la gardienne.' : bn ? `Sélectionnez les ${bn} joueuses qui commencent sur le banc. Les autres commencent sur le terrain.` : 'Toutes les joueuses commencent sur le terrain.'}</div><div class=g2 style="margin-top:6px">${V.gk ? fld.map(p => card(p, V.bench.includes(p.id) ? 'on' : '', 'st:' + p.id, V.bench.includes(p.id) ? '✓ Banc' : 'Terrain')).join('') : ''}</div>
  <h2>4 · Rotation</h2><div class=card><div class=sw><b>Visée : toutes les ${V.rot} min</b><button class=step data-a=rot data-v=-1>−</button><button class=step data-a=rot data-v=1>+</button></div><div class=mu>Le moteur ajuste la durée des blocs (±) pour approcher l'égalité sans rotations trop courtes.</div></div>
  <button class="btn pri w" data-a=begin ${ok ? '' : 'disabled'}>Lancer le match</button>${ok ? '' : '<div class=mu>Choisissez la gardienne et complétez la composition.</div>'}`;
}
function match() {
  const R = E.rep(M, Date.now()), ids = R.order, gp = E.gkProblem(M, Date.now());
  const cardOf = id => { const p = R.P[id]; return `<button class="pc ${id === R.gk ? 'gk' : p.pos === 'bench' ? 'bn' : ''}" data-a="pl:${id}"><span class=nm>${id === R.gk ? '🧤 ' : ''}${esc(dn(id))}</span><b data-k="p:${id}"></b><i data-k="c:${id}"></i></button>`; };
  const fl = ids.filter(i => R.P[i].pos === 'field'), bn = ids.filter(i => R.P[i].pos === 'bench'), out = ids.filter(i => R.P[i].pos === 'out');
  const rot = rotationHtml();
  return `<div class=hd><span class=pill data-k=phase></span><span class="mu sm" data-k=per></span><button class=ic data-a=menu aria-label=Menu>⋯</button></div>
  <div class=top><div class=ringw><svg viewBox="0 0 160 160"><defs><linearGradient id=g x1=0 y1=0 x2=1 y2=1><stop offset=0 stop-color="#3b7bff"/><stop offset=.55 stop-color="#7c4dff"/><stop offset=1 stop-color="#ff5fa8"/></linearGradient></defs><circle cx=80 cy=80 r=70 class=trk /><circle cx=80 cy=80 r=70 class=prg data-k=ring /></svg><div class=ctr><b data-k=left></b><span class="mu sm">restant</span></div></div>
  <div class=info>Prochaine rotation<b class=big data-k=next></b>Match <b data-k=tot></b><br>Écart global <b data-k=spread></b></div></div>
  <div class=row><button class="btn pri" data-a=run data-k=runbtn></button><button class=btn data-a=manual>⇄ Changement</button></div>
  ${M.phase === 'break' ? '<div class=card>Pause · <b data-k=breakleft></b><span class=mu> · reprise manuelle</span></div>' : ''}${gp ? `<div class=alert>⚠️ ${esc(gp)} <button class="btn no" data-a=gkmenu>Résoudre</button></div>` : ''}<div id=rotation>${rot}</div>
  <h2>Sur le terrain (${R.fieldCount}/${M.cfg.slots})</h2><div class=g4>${fl.map(cardOf).join('')}</div>
  ${bn.length ? `<h2>Banc</h2><div class=g4>${bn.map(cardOf).join('')}</div>` : '<p class=mu>Aucune remplaçante.</p>'}
  ${out.length ? `<h2>Indisponibles</h2><div class=g4>${out.map(i => `<button class="pc out" data-a="pl:${i}"><span class=nm>${esc(dn(i))}</span><i>${fmt(R.P[i].play)}</i></button>`).join('')}</div>` : ''}`;
}
function result() {
  const r = V.rec, mx = Math.max(...r.rows.map(x => x.play), 1);
  return `<h1>Bilan du match</h1><div class=mu>${esc(new Date(r.date).toLocaleString('fr-BE'))} · ${esc(r.fmt)} · durée jouée ${fmt(r.duration)}</div>
  <div class=card><b>Écart global : ${fmt(r.spread)}</b> <span class=mu>(joueuses comparables, ajusté à la disponibilité)</span><br><span class="mu sm">Écart brut des joueuses présentes tout le match : ${fmt(r.rawSpread)}.${r.spread < 1500 ? '' : ' L\'égalité parfaite n\'a pas été atteinte.'}</span></div>
  ${r.rows.map(x => `<div class=card style="padding:12px"><div class=sw style="border:0;padding:0"><b>${esc(x.name)}${x.wasGk ? ' 🧤' : ''}${x.out ? ' (indisponible)' : ''}</b><span><b>${fmt(x.play)}</b></span></div><div class=bar><i style="width:${x.play / mx * 100}%"></i></div>
  <div class="mu sm">champ ${fmt(x.champMs)}${x.gkMs ? ' · gardienne ' + fmt(x.gkMs) : ''} · banc ${fmt(x.bench)} · ${x.subs} chgt${x.diff == null ? '' : ' · cible ' + fmt(x.target) + ' · écart ' + sgn(x.diff)}</div></div>`).join('')}
  <p class=mu>Bilan temporaire : il disparaît au retour à l’accueil.</p><button class="btn pri w" data-a=home>Accueil</button>`;
}
function settings() {
  const f = formats[V.fmt], num = (k, l, step) => `<div class=sw><b>${l}</b><button class=step data-a=fp data-v="${k}:-1">−</button><span style="min-width:28px;text-align:center">${f[k]}</span><button class=step data-a=fp data-v="${k}:1">+</button></div>`;
  return `<div class=hd><button class=ic data-a=home>‹</button></div><h1>Paramètres</h1>
  <h2>Effectif <span class=mu>(local, jamais envoyé)</span></h2><div class=card>${players.map(p => `<div class=sw><b>${esc(fullName(p))}</b><button class=step data-a="ren:${p.id}">✎</button><button class=step data-a="del:${p.id}">🗑</button></div>`).join('') || '<span class=mu>Aucune joueuse.</span>'}
  <button class="btn w" data-a=add>+ Ajouter une joueuse</button></div>
  <h2>Règles — ${esc(f.label)}</h2><div class=row><button class=btn data-a=fmtset data-v=outdoor>Outdoor</button><button class=btn data-a=fmtset data-v=indoor>Indoor</button></div>
  <div class=card>${V.fmt === 'indoor' ? '<p>6 joueuses · 4 × 10 min · pauses 1 / 3 / 1 min</p>' : num('slots', 'Joueuses sur le terrain (gardienne incl.)')}${V.fmt === 'indoor' ? '' : num('periods', 'Nombre de périodes')}${V.fmt === 'indoor' ? '' : num('periodMin', 'Durée d\'une période (min)')}${V.fmt === 'indoor' ? '' : num('breakMin', 'Pause entre périodes (min)')}${num('rotMin', 'Intervalle de rotation visé (min)')}<button class="btn w" data-a=resetFmt>Revenir aux valeurs par défaut</button>
  <p class="mu sm">Valeurs par défaut issues des documents Hockey Belgium 2025-2026 (voir README). <b>Aucun règlement 2026-2027 n'a pu être consulté</b> : vérifiez-les avant la saison.</p></div>
  <h2>Données</h2><div class=card><button class="btn w" data-a=testSound>🔊 Tester le son et la vibration</button>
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
    else if (p.pos === 'field') h += `<h2>Sort pour…</h2>${ids(R, 'bench').map(x => btn(`do:sub:${S.id}:${x}`, esc(dn(x)) + ` <span class=mu>(${fmt(R.P[x].play)})</span>`)).join('') || '<div class=mu>Aucune remplaçante.</div>'}${btn('do:out:' + S.id, 'Blessée / quitte le match', 'no')}${btn('do:gk:' + S.id, 'Devient gardienne (échange)')}`;
    else if (p.pos === 'bench') h += `<h2>Entre à la place de…</h2>${R.fieldCount < M.cfg.slots ? btn('do:enter:' + S.id, 'Place libre', 'ok') : ''}${ids(R, 'field').filter(x => x !== R.gk).map(x => btn(`do:sub:${x}:${S.id}`, esc(dn(x)))).join('')}${btn('do:out:' + S.id, 'Blessée / indisponible', 'no')}${btn('do:gk:' + S.id, 'Devient gardienne')}`;
    else h += btn('do:back:' + S.id, 'Remettre sur le banc', 'ok'); }
  if (S.t === 'manual') h = `<h2 style="margin:0">Changement manuel</h2>${agoRow}` + (S.out ? `<h2>${esc(dn(S.out))} sort — qui entre ?</h2>${ids(R, 'bench').map(x => btn(`do:sub:${S.out}:${x}`, esc(dn(x)))).join('') || '<div class=mu>Aucune remplaçante.</div>'}` : `<h2>Qui sort ?</h2><div class=g2>${ids(R, 'field').filter(x => x !== R.gk).map(x => `<button class=pc data-a="mo:${x}"><span class=nm>${esc(dn(x))}</span></button>`).join('')}</div>`);
  if (S.t === 'gk') h = `<h2 style="margin:0">Gardienne</h2><div class=mu>La nouvelle gardienne prend le poste ; l'ancienne ${R.gk ? 'reste disponible comme joueuse de champ (échange)' : 'est indisponible'}.</div>${agoRow}
    ${R.gk ? btn('gkinj', 'Gardienne blessée / part : la remplacer', 'no') : ''}<h2>Nouvelle gardienne</h2>${R.order.filter(x => x !== R.gk && R.P[x].pos !== 'out').map(x => btn(`do:${S.inj ? 'gkinj' : 'gk'}:${x}`, esc(dn(x)))).join('')}`;
  if (S.t === 'menu') h = `<h2 style="margin:0">Menu</h2><div class=sw><b>Rotation visée ${M.cfg.rotMin} min</b><button class=step data-a=mrot data-v=-1>−</button><button class=step data-a=mrot data-v=1>+</button></div>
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
  set('left', fmt(pm - pt)); set('per', `Période ${pi + 1}/${M.cfg.periods}`); set('tot', fmt(t) + ' / ' + fmt(E.total(M)));
  set('next', !bench ? 'Aucune rotation nécessaire' : rem < 3e4 ? '—' : fmt(Math.max(0, M.nextDue - t)));
  const nx = document.querySelector('[data-k=next]'); if (nx) nx.style.fontSize = bench ? '' : '15px';
  set('phase', { ready: 'Prêt', play: '● En jeu', paused: '⏸ Pause', break: '☕ Pause (temps non compté)', done: 'Terminé' }[M.phase] || '');
  set('runbtn', M.running ? '⏸ Pause' : M.phase === 'ready' ? '▶ Démarrer' : M.phase === 'break' ? `▶ Période ${pi + 1}` : '▶ Reprendre'); set('spread', fmt(sm.spread));
  const r = document.querySelector('[data-k=ring]'); if (r) r.style.strokeDashoffset = 440 * (pt / pm);
  const dm = {}; sm.rows.forEach(x => { dm[x.id] = x.diff; });
  for (const id of R.order) { const p = R.P[id]; set('p:' + id, p.pos === 'bench' ? '⏳ ' + fmt(R.t - p.chg) : fmt(p.play));
    set('c:' + id, p.pos === 'bench' ? 'jeu ' + fmt(p.play) : (dm[id] == null ? '' : sgn(dm[id]) + ' · ') + '▶' + fmt(R.t - p.chg)); }
}
// ---- actions ----
const closeAll = () => { V.sheet = null; V.ago = 0; };
function afterEdit() { E.replan(M, Date.now()); V.prop = null; V.previewKey = null; save(); closeAll(); }
function finish() { const r = E.summary(M, Date.now()), rec = Object.assign(r, { date: Date.now(), fmt: M.cfg.label, cfg: M.cfg }); M = null; removeLocal('wmm3.cur'); store(); unwake(); V.rec = rec; V.screen = 'result'; V.prop = null; V.sheet = null; V.recovering = false; }
function autoStart() { const fld = V.sel.filter(id => id !== V.gk); const n = Math.max(0, fld.length - (formats[V.fmt].slots - 1)); V.bench = V.gk ? V.bench.filter(id => fld.includes(id)).slice(0,n) : []; }
function doEvent(k, x, y) { const now = Date.now(), t = V.ago ? Math.max(0, E.el(M, now) - V.ago * 6e4) : undefined; let ok = false;
  if (k === 'sub') ok = E.sub(M, now, x, y, t); if (k === 'enter') ok = E.enter(M, now, x, t); if (k === 'out') ok = E.setOut(M, now, x, t); if (k === 'back') ok = E.back(M, now, x, t); if (k === 'gk') ok = E.setGk(M, now, x, t); if (k === 'gkinj') ok = E.replaceInjuredGk(M, now, x, t);
  if (!ok) { toast('Changement impossible ou incohérent : rien n\'a été enregistré.'); setTimeout(() => { const e = $('#toast'); e && e.remove(); }, 3000); return; } afterEdit(); }
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return; const [a, ...r] = el.dataset.a.split(':'), v = el.dataset.v, id = r[0], now = Date.now(), c = formats[V.fmt];
  try { navigator.vibrate && navigator.vibrate(8); } catch (e) {}
  const A = {
    home: () => { M = null; removeLocal('wmm3.cur'); V.rec = null; V.prop = null; players = players.filter(p=>!p.temporary); unwake(); V.screen = 'home'; }, settings: () => { V.screen = 'settings'; }, close: closeAll,
    fmt: () => { if (M) { V.sheet = { t: 'overwrite' }; V.pendFmt = v; return; } newMatch(v); }, discard: () => { M = null; removeLocal('wmm3.cur'); V.sheet = null; newMatch(V.pendFmt); },
    tog: () => { V.sel = V.sel.includes(id) ? V.sel.filter(x => x !== id) : [...V.sel, id]; if (!V.sel.includes(V.gk)) V.gk = null; autoStart(); },
    gk: () => { V.gk = id; autoStart(); }, st: () => { if (!V.gk || id === V.gk || !V.sel.includes(id)) return; const n = Math.max(0, V.sel.length - c.slots); if (V.bench.includes(id)) V.bench = V.bench.filter(x => x !== id); else if (V.bench.length < n) V.bench.push(id); },
    rot: () => { V.rot = Math.max(1, Math.min(30, V.rot + +v)); },
    begin: () => { if (!V.gk || !V.sel.includes(V.gk) || V.sel.length < 2 || V.bench.length !== Math.max(0,V.sel.length-c.slots)) return; initAudio(); const pr = players.filter(p => V.sel.includes(p.id)), cfg = Object.assign({}, c, { rotMin: V.rot }), sn = shortNames(players);
      M = E.create(cfg, pr.map(p => ({ id: p.id, name: fullName(p) })), V.gk, pr.filter(p => p.id !== V.gk && !V.bench.includes(p.id)).map(p => p.id), now); M.names = {}; players.forEach(p => { if (V.sel.includes(p.id) || true) M.names[p.id] = { s: sn[p.id], f: fullName(p), in: V.sel.includes(p.id) }; });
      Object.keys(M.names).forEach(k => { if (!V.sel.includes(k)) delete M.names[k]; }); M.allNames = sn; save(); V.screen = 'match'; V.prop = null; V.previewKey = null; E.replan(M,now); wake(); },
    resume: () => { initAudio(); V.sheet = null; V.screen = 'match'; V.fmt = M.cfg.label.toLowerCase(); V.prop = null; V.previewKey = null; if (M.running && now - (M.seen || now) > 15000) { V.recovering = true; V.sheet = { t: 'gap' }; } wake(); },
    gapkeep: () => { V.recovering = false; closeAll(); }, gappause: () => { E.pause(M, M.seen); V.recovering = false; closeAll(); save(); },
    clockfix: () => { const x = prompt('Temps de match écoulé (mm:ss ou minutes) :', fmt(E.el(M, now))); if (x == null) return 1; const m = x.split(':'), ms = m.length > 1 ? (+m[0] * 60 + +m[1]) * 1000 : +m[0] * 6e4;
      if (!isFinite(ms) || ms < 0) { toast('Valeur invalide'); return; } E.setClock(M, now, ms); V.recovering = false; closeAll(); save(); },
    run: () => { initAudio(); if (M.running) E.pause(M, now); else E.start(M, now); wake(); save(); },       // toujours possible, même avec une rotation proposée
    whistle: () => { const x = E.endPeriodNow(M, now); closeAll(); V.prop = null; if (x === 'end') return finishNow(); save(); },
    pl: () => { V.sheet = { t: 'pl', id }; }, manual: () => { V.sheet = { t: 'manual', out: null }; }, mo: () => { V.sheet = { t: 'manual', out: id }; }, menu: () => { V.sheet = { t: 'menu' }; },
    gkmenu: () => { V.sheet = { t: 'gk' }; }, gkinj: () => { V.sheet = { t: 'gk', inj: true }; }, ago: () => { V.ago = Math.max(0, Math.min(60, V.ago + +v)); },
    do: () => { doEvent(r[0], r[1], r[2]); }, late: () => { const p = players.find(x => x.id === id), sn = M.allNames || shortNames(players); if (E.addLate(M, now, { id, name: fullName(p) }, V.ago ? Math.max(0, E.el(M, now) - V.ago * 6e4) : undefined)) { M.names[id] = { s: sn[id], f: fullName(p) }; afterEdit(); } },
    undo: () => { E.undo(M); afterEdit(); }, mrot: () => { M.cfg.rotMin = Math.max(1, M.cfg.rotMin + +v); E.replan(M, now); save(); },
    testSound: () => { initAudio(); beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} toast(AC ? '🔊 Son lancé (si rien : volume / mode silencieux).' : 'Audio non disponible sur ce navigateur — les alertes visuelles restent actives.'); setTimeout(() => { const t = $('#toast'); t && t.remove(); }, 3000); },
    endask: () => { V.sheet = { t: 'end' }; }, endok: () => finishNow(),
    r1: () => { if (!M || M.phase === 'done' || V.recovering || !V.prop?.length) return; const i = +id, p = V.prop[i]; if (!p || !E.apply(M, now, p)) toast('Ce changement n\'est plus valable : ignoré.'); finalizeProp(now); },    // revalidé à l'instant du clic
    rall: () => { if (!M || M.phase === 'done' || V.recovering || !V.prop?.length) return; let bad = 0; V.prop.forEach(p => { if (!E.apply(M, now, p)) bad++; }); V.prop = []; if (bad) toast(bad + ' changement(s) périmé(s) ignoré(s).'); finalizeProp(now); },
    rpost: () => { M.nextDue = E.el(M, now) + 6e4; V.prop = null; save(); },
    rmod: () => { M.nextDue = E.el(M, now) + 6e4; V.prop = null; V.sheet = { t: 'manual', out: null }; save(); },
    ren: () => { const p = players.find(x => x.id === id), n = prompt('Prénom ; Nom', p.first + ';' + p.last); if (n) { const [f, ...l] = n.split(';'); p.first = f.trim(); p.last = l.join(';').trim(); store(); } },
    del: () => { if (confirm('Supprimer cette joueuse ?')) { players = players.filter(x => x.id !== id); V.sel = V.sel.filter(x => x !== id); store(); } },
    add: () => { V.sheet = { t:'add' }; }, addsave: addPlayer,
    fmtset: () => { V.fmt = v; }, fp: () => { const [k, d] = v.split(':'); formats[V.fmt][k] = Math.max(k === 'breakMin' ? 0 : 1, formats[V.fmt][k] + +d); store(); },
    resetFmt: () => { if (confirm('Rétablir les valeurs par défaut ?')) { formats[V.fmt] = Object.assign({}, E.FORMATS[V.fmt]); store(); } },
    doupdate: () => { if (M) { toast('Mise à jour disponible après la fin du match.'); return 1; } navigator.serviceWorker.getRegistration().then(r => r && r.waiting && r.waiting.postMessage({ type: 'SKIP' })); return 1; }
  };
  const keep = (A[a] || (() => {}))(); if (keep !== 1) render();
});
function newMatch(k) { V.fmt = k; V.rot = formats[k].rotMin; V.sel = eligible().map(p => p.id); V.gk = null; V.bench = []; V.screen = 'setup'; V.sheet = null; autoStart(); }
function finalizeProp(now) { E.replan(M, now); V.prop = null; V.previewKey = null; save(); }
function finishNow() { finish(); render(); }

function addPlayer() {
  const name = ($('#playerName').value || '').trim(); if (!name) { toast('Saisissez un prénom.'); return 1; }
  const permanent = $('#permanent').checked;
  const id = 'p' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const p = {id, first:name, last:'', formats:[M ? M.cfg.label.toLowerCase() : V.fmt], temporary:!permanent};
  if (M && !E.addLate(M,Date.now(),{id,name})) { toast('Ajout impossible'); return 1; }
  players.push(p); V.sel.push(id); store();
  if (M) { M.names[id] = {s:name,f:name}; afterEdit(); }
  else { autoStart(); closeAll(); }
}
function syncPreview(now) {
  if (V.recovering) return;
  const key = M.seq + ':' + M.events.length + ':' + M.nextDue + ':' + M.period;
  if (key !== V.previewKey) { V.prop = E.preview(M,now); V.previewKey = key; }
  // Revalider les paires restantes après une validation partielle.
  const R = E.rep(M,now);
  V.prop = (V.prop || []).filter(r => R.P[r.inn]?.pos === 'bench' && (!r.out || R.P[r.out]?.pos === 'field'));
}
function rotationHtml() {
  if (!M || V.recovering || !E.hasBench(M,Date.now())) return '';
  const due = E.due(M,Date.now()), warn = M.running && M.nextDue - E.el(M,Date.now()) <= 30000;
  return `<div class=rot style="animation:${due || warn ? '' : 'none'}"><b>${due ? '🔔 ROTATION CONSEILLÉE' : warn ? '🔔 PRÉPAREZ LE CHANGEMENT' : 'PROCHAINE ROTATION'}</b><span class="mu sm">${due ? ' · validez les changements effectués' : ' · changements possibles dès maintenant'}</span><div class=g2 style="margin-top:6px">${(V.prop || []).map((r,i)=>`<button class="btn ok" data-a="r1:${i}" style="min-height:44px;padding:6px;font-size:14px">${r.out ? esc(dn(r.out)) : '∅'} → ${esc(dn(r.inn))} ✓</button>`).join('')}</div>${V.prop?.length ? '' : '<div class=mu>Aucun échange utile à cette échéance.</div>'}<div class=row style="margin-top:6px"><button class="btn ok" data-a=rall ${V.prop?.length ? '' : 'disabled'} style="min-height:44px">Effectuer les changements</button><button class="btn wa" data-a=rpost style="min-height:44px">Reporter</button><button class=btn data-a=rmod style="min-height:44px">Modifier</button></div></div>`;
}
function refreshRotation(now) {
  syncPreview(now);
  const delta = M.nextDue - E.el(M,now);
  const alertKey = M.nextDue + ':' + (delta <= 0 ? 'due' : 'warn');
  if (V.prop?.length && M.running && delta <= 30000 && V.alertKey !== alertKey) { V.alertKey = alertKey; alertUser(); }
  const el = $('#rotation'), html = rotationHtml(); if (el && V.rotHtml !== html) { el.innerHTML = html; V.rotHtml = html; }
  if (E.due(M,now) && !V.prop?.length) { E.replan(M,now); V.previewKey = null; save(); }
}

// ---- boucle ----
let lastSave = 0;
setInterval(() => {
  if (!M || V.screen !== 'match' || V.recovering) return;              // rien d'automatique tant que le coach n'a pas confirmé la récupération
  const now = Date.now(), r = E.tick(M, now);
  if (r) { alertUser(); V.prop = null; if (r === 'end') { finish(); return render(); } save(); render(); }
  refreshRotation(now);
  upd(); if (now - lastSave > 3000) { lastSave = now; save(); }
}, 250);
window.addEventListener('pagehide', () => { if (M) { if (!V.recovering) M.seen = Date.now(); save(); } });
if (HTTP && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => { const chk = () => { if (reg.waiting && navigator.serviceWorker.controller) { V.update = true; if (V.screen === 'home') render(); } };
  chk(); reg.addEventListener('updatefound', () => reg.installing && reg.installing.addEventListener('statechange', chk)); }).catch(() => {});
if (HTTP && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!M) location.reload(); });   // jamais de rechargement pendant un match qui tourne
render();
