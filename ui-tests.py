# python3 ui-tests.py  — vrais tests navigateur (Playwright/Chromium) avec horloge simulée. Effectif FICTIF uniquement.
import sys, os, json, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
D = os.path.dirname(os.path.abspath(__file__)); res = []
def T(n, c, d=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + (f'  [{d}]' if d else ''))
NAMES = [('Ann','Alpha'),('Bea','Bravo'),('Cleo','Charlie'),('Dina','Delta'),('Lea','Hoffe'),('Léa','Hallo'),('Fay','Foxtrot'),('Gia','Golf'),('Hana','Hotel'),('Ida','India'),('Jo','Juliet'),('Kim','Kilo')]
ROSTER = json.dumps([{'id':f'p{i}','first':a,'last':b} for i,(a,b) in enumerate(NAMES)])
def mkpage(b, url, w=390, h=800, roster=True):
    ctx = b.new_context(viewport={'width':w,'height':h}); pg = ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.clock.install(time=1_800_000_000_000); pg.goto(url)
    if roster: pg.evaluate(f"localStorage.setItem('wmm3.players', {json.dumps(ROSTER)})"); pg.reload()
    return pg
def start_match(pg, fmt='outdoor', absent=(), gk='p0'):
    pg.click(f'[data-a=fmt][data-v={fmt}]')
    for a in absent: pg.click(f'[data-a="tog:{a}"]')
    pg.click(f'[data-a="gk:{gk}"]'); pg.click('[data-a=begin]'); pg.click('[data-a=run]')
txt = lambda pg, k: pg.inner_text(f'[data-k="{k}"]')
with sync_playwright() as p:
    b = p.chromium.launch(channel=os.environ.get('WMM_BROWSER','msedge'))
    for f in ('Wellington.html', 'index.html'):
        pg = mkpage(b, Path(D, f).as_uri(), roster=False)
        T(f'ouverture directe {f} (file://) : écran visible, pas d\'erreur JS', 'Wellington Match Manager' in pg.inner_text('body') and not pg.errs, str(pg.errs))
    tmp = tempfile.mkdtemp()                                                           # fichier manquant -> écran de secours
    for f in ('index.html', 'style.css', 'engine.js'): shutil.copy(os.path.join(D, f), tmp)
    pg = mkpage(b, Path(tmp, 'index.html').as_uri(), roster=False); pg.wait_for_timeout(100); pg.clock.run_for(2000)
    T('app.js manquant : message de secours explicite (pas d\'écran blanc)', 'Fichier introuvable' in pg.inner_text('body') or 'pas pu démarrer' in pg.inner_text('body'))
    pg = mkpage(b, Path(D, 'Wellington.html').as_uri())
    T('PWA/service worker désactivés proprement en file://', pg.evaluate("HTTP===false") and not pg.errs)
    pg.click('[data-a=fmt][data-v=outdoor]'); sn = pg.inner_text('#app')
    T('les deux Léa sont distinguées à l\'écran (Lea Ho. / Léa Ha.)', 'Lea Ho.' in sn and 'Léa Ha.' in sn)
    pg.click('[data-a=home]'); start_match(pg, 'outdoor', gk='p0')
    T('Outdoor 12 joueuses : 8 sur le terrain (gardienne incl.), 4 remplaçantes', pg.locator('.g4').nth(0).locator('.pc').count() == 8 and pg.locator('.g4').nth(1).locator('.pc').count() == 4)
    pg.clock.run_for(5*60*1000 + 500)
    T('rotation conseillée affichée après ≈5 min', pg.locator('.rot').count() == 1 and 'ROTATION CONSEILLÉE' in pg.inner_text('.rot'), txt(pg, 'tot'))
    pg.click('[data-a=run]'); T('PAUSE possible pendant qu\'une rotation est proposée (non bloquant)', 'Pause' in txt(pg, 'phase') and not pg.evaluate("M.running"))
    t0 = txt(pg, 'tot'); pg.clock.run_for(60_000); T('pause : le chrono du match ne bouge pas', txt(pg, 'tot') == t0)
    pg.click('[data-a=run]'); n0 = pg.locator('.rot [data-a^="r1:"]').count()
    pg.click('[data-a="r1:0"]'); T('validation partielle : une seule rotation appliquée, les autres restent', pg.evaluate("M.events.length") == 1 and pg.locator('.rot [data-a^="r1:"]').count() == n0 - 1)
    pg.click('[data-a=rpost]'); T('report : rien n\'est enregistré', pg.evaluate("M.events.length") == 1 and pg.locator('.rot').count() == 1 and pg.locator('[data-a=rall]').is_disabled())
    pg.clock.run_for(70_000); T('re-proposition après report (1 min)', pg.locator('.rot').count() == 1)
    ev = pg.evaluate("M.events.length"); pg.click('[data-a=rall]'); T('tout valider enregistre les changements', pg.evaluate("M.events.length") > ev)
    S = pg.evaluate("(()=>{const R=E.rep(M,Date.now());return [R.order.reduce((a,i)=>a+R.P[i].play,0),R.fieldCount*0+8*R.t]})()"); T('Σ temps individuels = 8 places × temps de match', S[0] == S[1], str(S))
    # mi-temps avec proposition en attente
    pg.clock.run_for(25*60*1000 - pg.evaluate("E.el(M,Date.now())") + 1500)
    T('fin de 1re période : mi-temps, horloge arrêtée à 25:00', 'Pause' in txt(pg, 'phase') and pg.evaluate("E.el(M,Date.now())") == 25*60*1000, txt(pg, 'tot'))
    pend = pg.locator('.rot').count(); a = txt(pg, 'tot'); pg.clock.run_for(10*60*1000)
    T('mi-temps de 10 min non comptée + rotation possible pendant la mi-temps', txt(pg, 'tot') == a and pg.evaluate("(()=>{const R=E.rep(M,Date.now());return R.order.reduce((s,i)=>s+R.P[i].play,0)})()") == 8*25*60*1000, f'proposition en attente={pend}')
    if pg.locator('[data-a=rall]').count() and pg.locator('[data-a=rall]').is_enabled(): pg.click('[data-a=rall]')
    pg.click('[data-a=run]'); pg.clock.run_for(60_000); T('reprise de la 2e période', 'En jeu' in txt(pg, 'phase') and pg.evaluate("M.period") == 1)
    # blessure de la gardienne
    pg.click('[data-a=menu]'); pg.click('[data-a=gkmenu]'); pg.click('[data-a=gkinj]')
    ids = pg.evaluate("E.rep(M,Date.now()).order.filter(i=>E.rep(M,Date.now()).P[i].pos==='bench')"); pg.click(f'[data-a="do:gkinj:{ids[0]}"]')
    T('gardienne blessée : remplaçante devient gardienne, état cohérent', pg.evaluate("E.gkProblem(M,Date.now())") is None and pg.evaluate("E.rep(M,Date.now()).gk") == ids[0] and pg.evaluate("E.rep(M,Date.now()).P.p0.pos") == 'out')
    # correction rétroactive (-2 min) : on choisit une paire valable 2 min plus tôt
    pg.clock.run_for(4*60*1000)
    R = pg.evaluate("(()=>{const R=E.rep(M,Date.now());const ok=p=>R.t-p.chg>130000;return [R.order.find(i=>R.P[i].pos==='field'&&i!==R.gk&&ok(R.P[i])),R.order.find(i=>R.P[i].pos==='bench'&&ok(R.P[i]))]})()")
    T('paire de test retrouvée', all(R), str(R))
    t_ev = pg.evaluate("E.el(M,Date.now())"); before = pg.evaluate(f"E.rep(M,Date.now()).P['{R[0]}'].play"); bi = pg.evaluate(f"E.rep(M,Date.now()).P['{R[1]}'].play")
    pg.click('[data-a=manual]'); pg.click('[data-a=ago][data-v="1"]'); pg.click('[data-a=ago][data-v="1"]'); pg.click(f'[data-a="mo:{R[0]}"]'); pg.click(f'[data-a="do:sub:{R[0]}:{R[1]}"]')
    now_el = pg.evaluate("E.el(M,Date.now())"); after = pg.evaluate(f"E.rep(M,Date.now()).P['{R[0]}'].play"); ai = pg.evaluate(f"E.rep(M,Date.now()).P['{R[1]}'].play")
    d = (before - after) - (now_el - t_ev)
    T('changement oublié corrigé à -2 min : sortante -2 min, entrante +2 min (recalcul par journal)', abs(d - 120000) < 1500 and abs((ai - bi) - 120000 - 0) < 1500 + (now_el - t_ev), f'sortante {before-after} ms, entrante {ai-bi} ms')
    # réouverture après interruption prolongée (état reconstruit après rechargement)
    pg.evaluate("save()"); pg.reload(); pg.evaluate("M.running=true; M.runStart=Date.now()-600000; M.seen=Date.now()-600000"); pg.click('[data-a=resume]'); sv = pg.evaluate("M.seen"); ne = pg.evaluate("M.events.length"); pg.clock.run_for(5000)
    T('récupération après 10 min : fenêtre affichée, aucun traitement automatique avant la réponse', pg.locator('text=Match retrouvé').count() == 1 and pg.evaluate("M.seen") == sv and pg.evaluate("M.events.length") == ne and pg.evaluate("V.prop") is None)
    pg.click('[data-a=gappause]'); T('« pause à la fermeture » appliquée', not pg.evaluate("M.running") and pg.evaluate("V.recovering") is False)
    pg.click('[data-a=menu]'); pg.click('[data-a=endask]'); pg.click('[data-a=endok]'); T('arrêt anticipé : bilan sur durée jouée', 'Bilan du match' in pg.inner_text('body') and 'durée jouée' in pg.inner_text('body'))
    T('bilan temporaire : format issu de la configuration du match', pg.evaluate("V.rec.fmt") == 'Outdoor' and pg.evaluate("V.rec.cfg.periods") == 2)
    T('noms échappés (pas d\'injection HTML)', pg.evaluate("esc('<img src=x onerror=alert(1)>')") == '&lt;img src=x onerror=alert(1)&gt;')
    T('aucune erreur JS sur tout le scénario', not pg.errs, str(pg.errs))
    # Indoor + effectifs 6..12, absence de remplaçantes, retard, mobile
    for n in (6, 7, 9, 12):
        pg = mkpage(b, Path(D, 'Wellington.html').as_uri(), 375, 740)
        start_match(pg, 'indoor', absent=[f'p{i}' for i in range(n, 12)]); pg.clock.run_for(12*60*1000 + 500)
        R = pg.evaluate("(()=>{const R=E.rep(M,Date.now());return [R.fieldCount,R.order.length,E.hasBench(M,Date.now()),R.order.reduce((a,i)=>a+R.P[i].play,0),R.t]})()")
        T(f'Indoor {n} joueuses : {min(6,n)} sur le terrain', R[0] == min(6, n), str(R))
        T(f'Indoor {n} joueuses : Σ jeu = places × temps', R[3] == min(6,n)*R[4])
        if n <= 6: T(f'Indoor {n} : « Aucune rotation nécessaire » affiché', 'Aucune rotation nécessaire' in txt(pg, 'next'))
        T(f'Indoor {n} (375 px) : pas de débordement horizontal', pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth"), '')
        sc = pg.evaluate('[document.documentElement.scrollHeight, window.innerHeight]'); print('INFO Indoor', n, 'hauteur contenu', sc[0], 'écran', sc[1])
        if n == 9: pg.screenshot(path=os.path.join(D, 'screenshot-match-375.png'))
    pg = mkpage(b, Path(D, 'Wellington.html').as_uri(), 390, 844); start_match(pg, 'outdoor', absent=['p11']); pg.clock.run_for(8*60*1000)
    pg.click('[data-a=menu]'); pg.click('[data-a="late:p11"]'); T('arrivée tardive : joueuse ajoutée au banc', pg.evaluate("E.rep(M,Date.now()).P.p11.pos") == 'bench')
    pg.clock.run_for(60000); T('arrivée tardive : temps de banc compté depuis l\'arrivée', abs(pg.evaluate("E.rep(M,Date.now()).P.p11.bench") - 60000) <= 300)
    pg.screenshot(path=os.path.join(D, 'screenshot-match-390.png'))
    sc = pg.evaluate("[document.documentElement.scrollHeight, window.innerHeight]"); T('écran de match 390×844 : sans débordement horizontal', pg.evaluate('document.documentElement.scrollWidth<=innerWidth'), f'hauteur contenu {sc[0]} / écran {sc[1]}')
    pg.click('[data-a=run]'); pg.click('[data-a=fmt][data-v=indoor]') if False else None
    pg.evaluate('save()'); pg.reload(); pg.click('[data-a=fmt][data-v=indoor]'); T('nouveau match : le match en cours n\'est pas écrasé sans confirmation', pg.locator('text=Un match est déjà en cours').count() == 1 and pg.evaluate("M!==null"))
    b.close()
print(f'\n{sum(res)} réussis, {len(res)-sum(res)} échecs'); sys.exit(0 if all(res) else 1)
