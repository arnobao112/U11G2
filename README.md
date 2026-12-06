# Wellington U11G2 — Match Manager V3.3.1

Application mobile statique, sans abonnement, compte, serveur applicatif ni dépendance externe à l’exécution.

## Remplacer la version GitHub Pages

1. Terminer tout match en cours avant la mise à jour, par prudence. Sauvegarder le dépôt actuel (commit ou archive de secours).
2. Décompresser `Wellington-V3.3.1-GitHub-Pages.zip`.
3. Dans le dépôt GitHub existant, déposer **le contenu** de l’archive à la racine du dossier publié par GitHub Pages (pas un dossier ZIP imbriqué). Remplacer les fichiers portant les mêmes noms.
4. Committer les changements sur la branche publiée. Dans Settings → Pages, conserver la source de publication existante. Si l’URL est déjà en service, il n’est pas nécessaire de la changer.
5. Ouvrir l’URL GitHub Pages sur un téléphone, vérifier que l’accueil affiche V3.3.1. Si l’ancienne version apparaît, fermer puis rouvrir l’application ; si une mise à jour est proposée, l’appliquer après la fin du match. Ne pas effacer les données du site si un match est en cours.
6. Effectuer un test hors ligne (mode avion après premier chargement et activation du service worker) et un match d’essai avant utilisation sur le terrain. Sur iPhone : Safari → Partager → Sur l’écran d’accueil. Sur Android : menu du navigateur → Installer / Ajouter à l’écran d’accueil.

Le ZIP complet contient aussi les tests, les résultats et les captures ; le ZIP GitHub Pages ne contient que les ressources utiles à la publication. Les chemins relatifs permettent le déploiement dans un sous-répertoire. `Wellington.html` est également fourni comme version autonome, sans dépendance de chargement externe ; en ouverture locale, l’installation PWA est désactivée.

## Utilisation

Choisir Indoor/Outdoor, décocher les absentes, choisir la gardienne puis le nombre demandé de joueuses qui commencent sur le banc. Le rythme recommandé apparaît dès que la composition est valide. Ajuster si besoin par pas de 30 secondes, puis démarrer au coup de sifflet. Les propositions apparaissent à l’avance et peuvent être validées en bloc ou individuellement, même avant le zéro. Les pauses démarrent automatiquement mais la reprise du jeu est manuelle. Une joueuse peut être sélectionnée pour accéder à ses actions spécifiques. Le bouton ⋯ regroupe les imprévus et les corrections. Le bilan est temporaire ; Terminer retourne à l’accueil.

## Fichiers

- `index.html`, `style.css`, `app.js`, `engine.js` : application et moteur séparé.
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` : PWA.
- `Wellington.html` : HTML autonome.
- `tests/`, `captures/`, `RAPPORT-TECHNIQUE.md`, `CHANGELOG.md` : validation, documentation et captures (archive complète).

## Tests de développement (facultatifs)

Exécuter depuis la racine avec Node.js :

```
node tests/engine.test.js
node tests/parity.test.js
node tests/events.test.js
node tests/pwa.test.js
```

Les tests navigateur fournis nécessitent Python, Playwright et Chromium (adapter `executable_path` si nécessaire). Ils ne sont pas nécessaires pour utiliser ou héberger l'application. `tests/mobile-inline.py` et `tests/advanced-ui.py` reproduisent les essais effectivement exécutés. `tests/mobile.py` contient l’essai sur fichier local, bloqué dans l’environnement de développement. Les échecs de navigation et les limites sont documentés dans le rapport technique.

## Mises à jour V3.3.1
Vérification à l’ouverture, au retour au premier plan, à la reconnexion et chaque minute. Activation et rechargement à l’accueil uniquement, sans match sauvegardé. Les utilisateurs V3.3 peuvent devoir appuyer une dernière fois sur Mettre à jour à l’accueil, ou fermer toutes les fenêtres Wellington puis rouvrir. Une connexion est nécessaire. À chaque future publication, modifier la constante CACHE dans sw.js (identifiant unique). Ne jamais effacer les données du site pour une mise à jour ordinaire.
