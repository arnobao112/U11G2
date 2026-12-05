WELLINGTON MATCH MANAGER V3 — 5 décembre 2026

UTILISATION IMMÉDIATE
Ouvrir Wellington.html dans Edge, Chrome ou un navigateur compatible JavaScript. Le fichier est autonome : aucun autre fichier requis, aucun serveur requis. La version installable utilise index.html avec les fichiers voisins.

Choisir Indoor ou Outdoor, désélectionner les absentes, choisir la gardienne puis modifier la composition si nécessaire. Lancer le match, puis Démarrer le chrono. Toutes les joueuses du format sont présélectionnées. Indoor : dix joueuses ; Outdoor : ces dix plus Violette et Charlotte. Seuls prénoms et initiales nécessaires figurent dans les sources.

ROTATIONS ET CHRONOS
La carte prédit les changements à l'instant prévu de rotation, à partir des temps projetés. À 30 secondes : préalerte visuelle et demande de son/vibration. À échéance : valider chaque changement réellement effectué ou Tout valider. Aucune substitution anticipée n'est enregistrée. Reporter décale d'une minute et recalcule la prévision. Modifier ouvre les changements manuels. Les validations partielles gardent les paires restantes ; chaque paire est vérifiée à son application.

Indoor : six sur le terrain, gardienne incluse, quatre périodes de dix minutes ; pauses de 1, 3 et 1 minute avec compte à rebours distinct. Les temps individuels ne tournent pas pendant les pauses. Les changements restent possibles. La reprise reste manuelle, même après expiration de la pause. La fin de période au coup de sifflet et les corrections rétroactives restent accessibles dans le menu.
Outdoor : configuration V2 conservée, par défaut 8 sur le terrain, 2 × 25 min, pause 10 min, rotation visée 5 min. Ces paramètres restent réglables. Les valeurs sont des paramètres de coaching, pas une certification réglementaire pour une saison.

AJOUT DE JOUEUSE
Ajouter une joueuse est disponible avant le match et dans le menu pendant le match. Saisir un prénom et, si nécessaire, des initiales. L'option Conserver dans l'effectif ajoute la joueuse au format courant pour les prochains matchs sur ce navigateur. Décocher pour un renfort ponctuel. Chaque ajout reçoit un identifiant unique, même si deux noms sont identiques. Une arrivée pendant le match commence sur le banc, avec une disponibilité calculée depuis l'arrivée ; la gardienne et les changements restent des choix explicites du coach.

DONNÉES
Aucun import, export ou historique de matchs. Seuls l'effectif permanent, les réglages et le match actif sont conservés localement. Le journal d'événements appartient uniquement au match actif et permet les corrections. À la fin du match, sa sauvegarde est supprimée ; le bilan n'existe qu'en mémoire et disparaît au retour à l'accueil ou au rechargement. Le retour à l'accueil efface également le match. Les anciens historiques wmm2.hist et wmm3.hist sont supprimés au chargement.
Les joueuses ponctuelles sont incluses dans la récupération du match actif, mais pas dans l'effectif permanent. Le stockage est propre au navigateur et à l'adresse ; changer de fichier, de navigateur ou de site ne transfère pas les données. Un stockage bloqué ou effacé empêche la récupération.

HÉBERGEMENT GRATUIT — GITHUB PAGES
Aucun site n'a été publié dans cette livraison.
1. Créer un dépôt public GitHub, par exemple wellington-match-manager. GitHub Pages est disponible pour les dépôts publics avec GitHub Free.
2. Extraire cette archive et déposer à la racine : index.html, app.js, engine.js, style.css, sw.js, manifest.webmanifest, icon.svg, icon-192.png, icon-512.png et .nojekyll. Les tests et captures ne sont pas nécessaires à l'hébergement.
3. Dans Settings > Pages, choisir Deploy from a branch, branche main, dossier /(root), puis Save.
4. Attendre la publication indiquée par GitHub et ouvrir l'adresse HTTPS affichée dans Pages. Vérifier le chargement avant de quitter la connexion.
5. L'installation sur l'écran d'accueil dépend du navigateur mobile. Le mode PWA nécessite HTTPS ou localhost ; il est désactivé pour file://. Wellington.html reste une version autonome sans service worker.
Documentation officielle consultée : https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

MISES À JOUR PWA
Le cache V3 est wmm-v3-20261205-1. Une nouvelle version doit changer cette valeur dans sw.js et être déployée avec tous ses fichiers. Le bouton de mise à jour est proposé à l'accueil et refuse de changer de version tant qu'un match existe. Le changement de contrôleur ne recharge pas un match actif. Seuls les caches portant le préfixe Wellington/wmm sont nettoyés ; les caches étrangers sont préservés.

SOURCES ET RECONSTRUCTION
Le moteur, l'interface et le CSS proviennent du véritable Wellington.html V2 joint à la conversation, et non d'une nouvelle conception. Le CSS est identique à celui de cette V2. Les fichiers séparés ont été extraits de ce fichier autonome, puis modifiés. Les fichiers PWA séparés n'étaient pas accessibles dans le transfert ; ils ont été reconstruits. Le script ui-tests.py joint a été adapté et exécuté. Le script des 83 tests moteur V2 n'était pas accessible ; seuls ses résultats étaient joints. tests.js est donc une nouvelle suite de régression du moteur existant, pas une prétendue réexécution des 83 tests historiques.
Pour reconstruire Wellington.html après modification des sources : python build.py

REPRODUIRE LES TESTS
Node.js : node tests.js
Python et Playwright : python -m pip install playwright
Un navigateur Microsoft Edge installé est utilisé par défaut.
python ui-tests.py
python ui-v3-tests.py
Pour Chrome installé, définir WMM_BROWSER=chrome dans l'environnement.
Les tests navigateur accélèrent l'horloge avec Playwright ; les clics et le rendu sont ceux du vrai navigateur. ui-v3-tests.py lance aussi un serveur localhost temporaire pour vérifier le cache hors ligne. Les tests produisent des captures PNG.
Consulter RAPPORT-TESTS.txt et les trois fichiers *results.txt.
