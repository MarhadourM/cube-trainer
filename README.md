# cube-trainer

Entraîneur de dernière couche (OLL / PLL) et timer pour Rubik's Cube, en une seule page HTML, compatible avec les cubes connectés GAN (Bluetooth).

## Fonctionnalités

- **Apprendre** : chaque cas OLL / PLL avec son algorithme, leçon guidée sur le cube (guidé, à trous, de mémoire), niveau de chaque cas bien visible.
- **S'entraîner** : cas aléatoires parmi ceux sélectionnés, chrono, temps par cas et moyennes.
- **Niveaux d'exécution** : Découvert, Bronze, Argent, Or, Maîtrisé, calculés en entraînement sur les 5 derniers passages (vitesse en tps, reconnaissance, régularité). Un cas est appris à partir d'Argent ; les seuils se règlent dans les Réglages.
- **Révisions** : un cas appris non travaillé depuis 3 j (Argent), 7 j (Or) ou 14 j (Maîtrisé) est à réviser ; « Réviser » lance l'entraînement sur ces cas.
- **Timer** : mélange guidé (blanc en haut, vert devant), inspection de 15 s, chrono plein écran pendant la solve.
- **Reconstruction** : découpage CFOP (croix, F2L 1-4, OLL, PLL) avec temps, mouvements et TPS ; noms des cas OLL / PLL ; rotations du cube mesurées par le gyroscope ou déduites des mouvements ; relecture 3D pilotable au clavier.
- **Historique et moyennes** : mo3, ao5, ao12, ao50, ao100 avec records, pénalités +2 / DNF.

## Utilisation

Ouvrir `index.html` dans Chrome ou Edge (Web Bluetooth est nécessaire pour connecter un cube GAN). Sans cube, le clavier (U R F D L B, Maj pour l'inverse) et la barre Espace pour le timer fonctionnent aussi.

Les données (progression, solves, réglages) restent dans le navigateur (localStorage) ; les Réglages permettent de les exporter et de les importer.

## Structure

Pas d'outil de build : `index.html` charge les feuilles de style puis les scripts dans l'ordre. Ce sont des scripts classiques (pas des modules) qui partagent leurs déclarations de haut niveau ; un fichier ne doit donc utiliser, **au chargement**, que ce qui est défini avant lui (le reste n'est appelé qu'après `boot()`). Le tout s'ouvre en double-clic comme sur GitHub Pages.

```
index.html                 balisage + ordre de chargement
css/                       base · learn · cube · train · modal · timer · responsive (dans cet ordre)
js/vendor/                 gan-web-bluetooth (librairie tierce, non modifiée)
js/cube/model.js           modèle du cube : états, notation, orientation, suivi d'un algo (window.Cube)
js/cube/algs.js            bibliothèque des cas OLL / PLL (window.Algs)
js/app/util.js             outils DOM et formatage
js/app/store.js            sauvegarde locale (localStorage)
js/app/cases.js            préparation des cas, mélanges qui cachent le cas, AUF
js/app/levels.js           niveaux d'exécution
js/app/diagram.js          schémas OLL / PLL
js/app/fx.js               sons, confettis
js/app/cube3d.js           cube 3D
js/app/world.js            état du cube, Bluetooth GAN, clavier
js/app/ui.js               en-tête, fenêtres, déroulé d'un algo (Tape)
js/app/settings.js         réglages, raccourcis
js/app/router.js           navigation entre les vues, gabarit commun
js/views/learn.js          Apprendre (leçons, enchaînement OLL + PLL)
js/views/train.js          S'entraîner
js/views/timer-analysis.js moyennes, reconstruction CFOP, orientation (gyroscope / déduction)
js/views/timer.js          Timer et fenêtre de reconstruction
js/main.js                 démarrage
```
