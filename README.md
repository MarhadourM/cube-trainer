# cube-trainer

Entraîneur de dernière couche (OLL / PLL) et timer pour Rubik's Cube, en une seule page HTML, compatible avec les cubes connectés GAN (Bluetooth).

## Fonctionnalités

- **Apprendre** : chaque cas OLL / PLL avec son algorithme, mise en place guidée sur le cube, répétition espacée.
- **S'entraîner** : cas aléatoires parmi ceux sélectionnés, chrono, temps par cas et moyennes.
- **Timer** : mélange guidé (blanc en haut, vert devant), inspection de 15 s, chrono plein écran pendant la solve.
- **Reconstruction** : découpage CFOP (croix, F2L 1-4, OLL, PLL) avec temps, mouvements et TPS ; noms des cas OLL / PLL ; rotations du cube mesurées par le gyroscope ou déduites des mouvements ; relecture 3D pilotable au clavier.
- **Historique et moyennes** : mo3, ao5, ao12, ao50, ao100 avec records, pénalités +2 / DNF.

## Utilisation

Ouvrir `index.html` dans Chrome ou Edge (Web Bluetooth est nécessaire pour connecter un cube GAN). Sans cube, le clavier (U R F D L B, Maj pour l'inverse) et la barre Espace pour le timer fonctionnent aussi.

Les données (progression, solves, réglages) restent dans le navigateur (localStorage) ; les Réglages permettent de les exporter et de les importer.
