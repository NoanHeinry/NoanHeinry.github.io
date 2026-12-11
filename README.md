# NoanOS — Portfolio de Noan Heinry

Portfolio en ligne au style « système d'exploitation » : **https://noanheinry.github.io/**

> Le dépôt s'appelle `NoanHeinry.github.io` : GitHub Pages publie donc le site directement à la racine de `noanheinry.github.io`.

## Contenu

| Fichier | Rôle |
| --- | --- |
| `index.html` | Version française du portfolio |
| `index_en.html` | Version anglaise |
| `style.css` | Styles communs aux deux versions du portfolio |
| `script.js` | Écran verrouillé d'accueil, fenêtres, horloge, recherche (`Ctrl + K`), liens internes, compétences cliquables, dépôts GitHub du widget, changement de langue |
| `life.js` | Jeu de la vie jouable (fenêtre « game_of_life.exe ») |
| `terminal.js` | Fenêtre Terminal et ses commandes (`help`, `whoami`, `neofetch`, `cv`, `lock`…) |
| `404.html` | Page d'erreur au style NoanOS, servie par GitHub Pages pour toute adresse inconnue |
| `documents/` | CV et présentations de projets (PDF) |
| `fonts/` | Polices du site (Barlow Condensed, Red Hat Text, Inter, Geist Mono) et leurs licences |
| `images/` | Photos, captures de projets et images d'aperçu pour le partage (`og-image.jpg`, `og-image-en.jpg`) |

## Astuces

- `Ctrl + K` (ou `⌘ + K`) : rechercher une compétence, un projet ou une section.
- `Échap` : fermer la fenêtre ouverte.
- Les fenêtres se déplacent par leur barre de titre ; double-clic pour agrandir, boutons pour réduire ou agrandir.
- Bouton **Start** : profil, toutes les sections, CV, contact et changement de langue.
- Fenêtre **Résumé** (ou bouton « Recruteur pressé ? ») : l'essentiel du profil en 30 secondes.
- Fenêtre **Terminal** : taper `help` pour la liste des commandes ; flèches haut et bas pour l'historique, `Tab` pour compléter.
- Compétences : un clic sur une technologie affiche les projets où elle a servi.
- Lecture rapide : les détails des projets, du stage et du suivi du BUT sont repliés (« Voir les détails », ou un clic sur une compétence) ; la recherche et les liens internes les ouvrent tout seuls.
- BUT Info : chaque apprentissage critique renvoie vers ses preuves (projets, stage, documents).
- Le widget de l'accueil affiche les derniers dépôts GitHub via l'API publique (mis en cache 30 minutes dans la session).
- Écran verrouillé d'accueil : on arrive face à l'appareil vu de l'extérieur, en 3D (un écran, ou un téléphone en portrait). Un clic ou une touche fait entrer dans l'écran, puis il se déverrouille sur le bureau. Il n'apparaît tout seul qu'une fois par session, et jamais sur un lien direct vers une fenêtre. Ces transitions sont jouées même si le système demande de réduire les animations, puisque c'est le visiteur qui les déclenche.
- Retour à l'écran verrouillé : icône cadenas à droite de la barre des tâches, « Verrouiller » dans le menu Start, ou la commande `lock` du Terminal.
- Style plat : surfaces pleines, bordures de 1 px et coins peu arrondis, sans ombre, halo, flou ni reflet (sauf dans la scène 3D de l'accueil).
- Polices hébergées avec le site, dans `fonts/` : Barlow Condensed pour les titres, Red Hat Text pour le texte, Inter pour l'horloge de l'écran verrouillé et le logo NOANOS du bureau, Geist Mono pour les étiquettes (licence SIL OFL).
- Icônes du bureau en dossiers « feuille qui dépasse », avec les icônes en couleur [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) de Microsoft (licence MIT) ; grille du bouton Démarrer : [Lucide](https://lucide.dev) (licence ISC). Les icônes sont intégrées en SVG dans la page.
- Lien direct vers une fenêtre : ajouter son identifiant après `#`, par exemple `index.html#projects`
  (`summary`, `about`, `projects`, `life`, `stage`, `skills`, `but-info`, `contact`, `terminal`).

## Développement

Site statique, sans dépendance ni étape de build : ouvrir `index.html` dans un navigateur suffit.
Toute modification poussée sur la branche `main` est publiée automatiquement par GitHub Pages.
