from pathlib import Path
import os,sys,json,threading,http.server,functools
from playwright.sync_api import sync_playwright
D=Path(__file__).resolve().parent
res=[]
def T(n,c):
 res.append(bool(c));print(('PASS ' if c else 'FAIL ')+n,flush=True)
def page(b,w=390):
 c=b.new_context(viewport={'width':w,'height':844});p=c.new_page();p.err=[];p.on('pageerror',lambda e:p.err.append(str(e)));p.clock.install(time=1800000000000);p.goto((D/'Wellington.html').as_uri());return p
def setup(p,mode='indoor'):
 p.click(f'[data-a=fmt][data-v={mode}]');p.click('[data-a="gk:w0"]')
def begin(p):p.click('[data-a=begin]');p.click('[data-a=run]')
def add(p,name,permanent=True):
 p.click('[data-a=add]');p.fill('#playerName',name);p.locator('#permanent').set_checked(permanent);p.click('[data-a=addsave]')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel=os.environ.get('WMM_BROWSER','msedge'))
 p=page(b);setup(p)
 T('Indoor : 10 joueuses intégrées, toutes sélectionnées',p.evaluate('V.sel.length')==10)
 T('Prénoms distincts et composition modifiable', 'Léa Ha.' in p.inner_text('#app') and 'Lea Ho.' in p.inner_text('#app') and p.locator('[data-a^="st:"]').count()==9)
 add(p,'Renfort',False);temp=p.evaluate('players.at(-1).id')
 T('Ajout ponctuel avant match sélectionné, non conservé',p.evaluate('V.sel.length')==11 and temp not in p.evaluate("localStorage.getItem('wmm3.players')"))
 begin(p)
 T('Prévision immédiate projetée avec validation désactivée',p.locator('.rot').count()==1 and p.locator('[data-a=rall]').is_disabled() and p.evaluate('JSON.stringify(V.prop)===JSON.stringify(E.preview(M,Date.now()))'))
 due=p.evaluate('M.nextDue');p.evaluate('window.alertCount=0; beep=()=>window.alertCount++; void 0')
 p.clock.run_for(due-p.evaluate('E.el(M,Date.now())')-31000)
 T('Avant préalerte : aucun changement enregistré',p.evaluate('M.events.length')==0 and p.evaluate('window.alertCount')==0)
 p.clock.run_for(1500)
 T('Préalerte 30 s sonore déclenchée et visuelle, validation bloquée','PRÉPAREZ' in p.inner_text('.rot') and p.evaluate('window.alertCount')==1 and p.locator('[data-a=rall]').is_disabled())
 p.clock.run_for(30000)
 T('Échéance : validation activée sans événement automatique',p.locator('[data-a=rall]').is_enabled() and p.evaluate('M.events.length')==0)
 p.click('[data-a="r1:0"]');T('Une validation enregistre une seule substitution',p.evaluate('M.events.length')==1)
 before=p.evaluate('M.events.length');p.click('[data-a=rpost]')
 T('Report : prévision recalculée et journal inchangé',p.evaluate('M.events.length')==before and p.evaluate('JSON.stringify(V.prop)===JSON.stringify(E.preview(M,Date.now()))') and p.locator('[data-a=rall]').is_disabled())
 p.click('[data-a=menu]');add(p,'Renfort',True);pid=p.evaluate('players.at(-1).id');arrival=p.evaluate('E.el(M,Date.now())')
 T('Ajout pendant match : identifiant distinct et permanent local',pid!=temp and pid in p.evaluate("localStorage.getItem('wmm3.players')") and p.evaluate(f'E.rep(M,Date.now()).P["{pid}"].pos')=='bench')
 p.clock.run_for(60000)
 T('Disponibilité calculée depuis arrivée réelle',abs(p.evaluate(f'E.rep(M,Date.now()).P["{pid}"].avail')-(p.evaluate('E.el(M,Date.now())')-arrival))<200)
 T('Ajout : prévision cohérente, gardienne exclue',p.evaluate('V.prop.every(r=>r.inn!==M.gk0&&r.out!==M.gk0)'))
 # Recalcul après blessure et changement manuel via l'interface existante.
 r=p.evaluate("(()=>{const R=E.rep(M,Date.now());return R.order.find(i=>R.P[i].pos==='field'&&i!==R.gk)})()")
 p.click(f'[data-a="pl:{r}"]');p.click(f'[data-a="do:out:{r}"]')
 T('Blessure : prévision recalculée sans joueuse indisponible',p.evaluate(f'V.prop.every(x=>x.inn!=="{r}"&&x.out!=="{r}")') and p.evaluate('JSON.stringify(V.prop)===JSON.stringify(E.preview(M,Date.now()))'))
 p.click(f'[data-a="pl:{r}"]');p.click(f'[data-a="do:back:{r}"]')
 T('Retour : disponibilité et prévision recalculées',p.evaluate(f'E.rep(M,Date.now()).P["{r}"].pos')=='bench' and p.evaluate('JSON.stringify(V.prop)===JSON.stringify(E.preview(M,Date.now()))'))
 p.evaluate('save()');p.reload();p.click('[data-a=resume]')
 T('Récupération conserve la joueuse ponctuelle du match',p.evaluate(f'E.rep(M,Date.now()).P["{temp}"]!==undefined'))

 p.click('[data-a=menu]');p.click('[data-a=endask]');p.click('[data-a=endok]')
 T('Fin : bilan immédiat sans sauvegarde du match',p.evaluate("localStorage.getItem('wmm3.cur')") is None and p.evaluate('V.rec!==null'))
 p.click('[data-a=home]')
 T('Accueil : bilan effacé, ponctuelle supprimée, permanente conservée',p.evaluate('V.rec===null') and not p.evaluate(f'players.some(p=>p.id==="{temp}")') and p.evaluate(f'players.some(p=>p.id==="{pid}")'))
 T('Aucun bouton import/export/historique',p.locator('[data-a=hist],[data-a=expAll],[data-a=impAll],[data-a=csv]').count()==0)
 p.reload();setup(p,'outdoor');T('Outdoor : 12 joueuses de base présélectionnées',p.evaluate('V.sel.length')==12)
 # full indoor match breaks with real app clock loop, no automatic substitutions
 p=page(b,375);setup(p);begin(p)
 for i,duration in enumerate([60000,180000,60000]):
  remaining=p.evaluate('(M.period?M.ends[M.period-1]:0)+600000-E.el(M,Date.now())');p.clock.run_for(remaining+300)
  T(f'Pause {i+1} : durée prévue {duration//60000} min, chrono distinct',p.evaluate('M.phase')=='break' and p.evaluate('M.breakDuration')==duration and p.locator('[data-k=breakleft]').count()==1)
  times=p.evaluate('E.rep(M,Date.now()).order.map(i=>E.rep(M,Date.now()).P[i].play)');events=p.evaluate('M.events.length')
  if p.locator('[data-a=rall]').is_enabled():p.click('[data-a=rall]')
  T(f'Pause {i+1} : changements validables',p.evaluate('M.events.length')>events)
  p.clock.run_for(duration+5000)
  T(f'Pause {i+1} : temps individuels figés et reprise manuelle',p.evaluate('E.rep(M,Date.now()).order.map(i=>E.rep(M,Date.now()).P[i].play)')==times and not p.evaluate('M.running') and p.inner_text('[data-k=breakleft]')=='00:00')
  p.click('[data-a=run]')
 p.screenshot(path=str(D/'screenshot-v3-375.png'),full_page=True)
 p.clock.run_for(600500)
 T('4e période : fin automatique à 40 min, sauvegarde supprimée',p.evaluate('V.rec.duration')==2400000 and p.evaluate("localStorage.getItem('wmm3.cur')") is None)
 T('Aucune erreur navigateur nouveaux scénarios',not p.err)
 # render unchanged SVG icon to PNG using browser
 for size in (192,512):
  ic=b.new_page(viewport={'width':size,'height':size},device_scale_factor=1);ic.goto((D/'icon.svg').as_uri());ic.evaluate("document.documentElement.style.width='100vw';document.documentElement.style.height='100vh'");ic.screenshot(path=str(D/f'icon-{size}.png'));ic.close()
 # PWA localhost, service worker offline and foreign cache preservation
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*a):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(D)))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/index.html'
 ctx=b.new_context();p=ctx.new_page();p.goto(url)
 p.evaluate("async()=>{await caches.open('another-app');await navigator.serviceWorker.ready}")
 p.wait_for_timeout(500);p.wait_for_function('navigator.serviceWorker.controller!==null')
 T('PWA : service worker v3 actif, cache étranger conservé',p.evaluate("async()=> (await caches.keys()).includes('wmm-v3-20261205-1') && (await caches.keys()).includes('another-app')"))
 ctx.set_offline(True);p.reload();p.wait_for_selector('[data-a=fmt]')
 T('PWA : rechargement hors ligne', 'Wellington Match Manager' in p.inner_text('#app'))
 ctx.set_offline(False);ctx.close();server.shutdown();b.close()
print(f'{sum(res)} réussis, {len(res)-sum(res)} échecs');sys.exit(0 if all(res) else 1)
