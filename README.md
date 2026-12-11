# Wellington U11G2 — Match Manager V3.3.2

Application mobile statique, sans abonnement, compte, serveur applicatif ni dépendance externe à l’exécution.

## Remplacer la version GitHub Pages

1. Terminer tout match en cours avant la mise à jour, par prudence. Sauvegarder le dépôt actuel (commit ou archive de secours).
2. Décompresser `Wellington-V3.3.2-GitHub-Pages.zip`.
3. Dans le dépôt GitHub existant, déposer **le contenu** de l’archive à la racine du dossier publié par GitHub Pages (pas un dossier ZIP imbriqué). Remplacer les fichiers portant les mêmes noms.
4. Committer les changements sur la branche publiée. Dans Settings → Pages, conserver la source de publication existante. Si l’URL est déjà en service, il n’est pas nécessaire de la changer.
5. Ouvrir l’URL GitHub Pages sur un téléphone, vérifier que l’accueil affiche V3.3.2. Si l’ancienne version apparaît, fermer puis rouvrir l’application ; si une mise à jour est proposée, l’appliquer après la fin du match. Ne pas effacer les données du site si un match est en cours.
6. Effectuer un test hors ligne (mode avion après premier chargement et activation du service worker) et un match d’essai avant utilisation sur le terrain. Sur iPhone : Safari → Partager → Sur l’écran d’accueil. Sur Android : menu du navigateur → Installer / Ajouter à l’écran d’accueil.

Le ZIP contient les ressources de publication et les tests du moteur. Les chemins relatifs permettent le déploiement dans un sous-répertoire. `Wellington.html` est également fourni comme version autonome, sans dépendance de chargement externe ; en ouverture locale, l’installation PWA est désactivée.

## Utilisation

Choisir Indoor/Outdoor, décocher les absentes, choisir la gardienne puis le nombre demandé de joueuses qui commencent sur le banc. Le rythme recommandé apparaît dès que la composition est valide. Ajuster si besoin par pas de 30 secondes, puis démarrer au coup de sifflet. Les propositions apparaissent à l’avance et peuvent être validées en bloc ou individuellement, même avant le zéro. Les pauses démarrent automatiquement mais la reprise du jeu est manuelle. Une joueuse peut être sélectionnée pour accéder à ses actions spécifiques. Le bouton ⋯ regroupe les imprévus et les corrections. Le bilan est temporaire ; Terminer retourne à l’accueil.

## Fichiers

- `index.html`, `style.css`, `app.js`, `engine.js` : application et moteur séparé.
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` : PWA.
- `Wellington.html` : HTML autonome.
- `tests-rotations.js`, `RESULTATS-ROTATIONS.txt` : validation du moteur.

## Tests de développement

`node tests-rotations.js` — simulations et comparaison avec le moteur réel.

## V3.3.2

Indoor : rotations groupées et décalées, 1/2/3 selon le banc, 2+2 avec quatre remplaçantes, alternance 2+3 avec cinq, groupes de trois au-delà. Aux pauses, les échanges utiles peuvent être plus nombreux. Outdoor inchangé. Le timing est l'intervalle entre deux groupes, non le temps de présence individuel. Les groupes sont recalculés en fonction des temps de jeu, sans cohortes fixes. Le cache PWA est renouvelé et la version autonome est incluse.

### V3.3.3
Logo U11G2 sur l’accueil, intégré au cache hors ligne et à la version autonome. Moteur inchangé.

### V3.3.4
Cartes verticales, choix direct des entrantes/sortantes, permutation des choix déjà proposés sans doublon, validation individuelle ou collective. Le rythme et le moteur restent inchangés.

### V3.3.5
Statut coloré sans modification de l’anneau. Rotation échue affichée en retard (+mm:ss), proposition conservée entre périodes et après report, validation explicite uniquement, conservation temporaire de la proposition dans le match actif. Tests : `node tests-rotations.js` et `node tests-validation.js`.
