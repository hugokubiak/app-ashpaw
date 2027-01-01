# Changelog

Format [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon le [versionnement sémantique](https://semver.org/lang/fr/). Un seul numéro de version pour tout le monorepo.

## [Unreleased]

### Added

- Corpus de test : photos de téléphone en CC0, images et vidéos fabriquées, fichiers abîmés ou piégés. Sources et licences dans `index.json`.
- Moteur : les trois modes, leurs réglages pour les images et les vidéos, et la vérification des réglages personnalisés.
- Moteur : le vrai type d'un fichier est reconnu à ses premiers octets, quel que soit son nom.
- Moteur : compression des images dans Node. Jamais plus lourd, jamais agrandi, orientation, transparence et animation gardées, métadonnées retirées.
- Moteur : compression des images dans le navigateur, dans un Web Worker. Même poids que dans Node, couleurs des photos d'iPhone converties dans tous les navigateurs.
- Moteur : vues prêtes à afficher (poids, gains, conversions, totaux) et noms des fichiers produits.
- `npm run measure` : poids, temps et qualité de chaque mode sur le corpus, avec une page de comparaison.
- Moteur : une image rendue telle quelle est nettoyée de ses informations personnelles, sans perte de qualité.
- Site : navigation entre les six écrans, sur ordinateur et sur téléphone, thèmes clair et sombre.
- Site : écran Compresser. Déposer, choisir ou coller des images, suivre chaque fichier, voir le gain, télécharger une image ou toutes dans un `.zip`.
- Site : comparaison avant et après, avec curseur, zoom et essai des autres modes sur une seule image.
- Site : réglages (thème, mode par défaut, originaux, GIF animés), gardés dans le navigateur avec le dernier mode et le dernier écran.
- Site : écran Nouveautés. Un article par version, avec sa bannière, un lien direct, et les flèches du clavier pour passer d'une version à l'autre.
- Labels automatiques sur les PR (type, portée, taille), titre des PR vérifié, modèles d'issues.

### Fixed

- Site : au-delà de 50 fichiers déposés, ceux en trop ne sont plus lus. Un gros dossier ne sature plus la mémoire.

### Removed

- Serveur de compression vidéo (`apps/api`). Les vidéos seront traitées dans le navigateur, comme les images.

## [0.0.1] - 2026-12-31

### Added

- Squelette du monorepo : paquets `core`, `input`, `vite-plugin` et `cli`, applications `web` et `api`, configuration TypeScript partagée.
- Lint, formatage, tests et script `npm run verify`, avec les frontières d'architecture vérifiées par ESLint.
- Intégration continue sur chaque PR : style, vérification complète et tests navigateur. Mises à jour hebdomadaires des dépendances.
- Un tag `v*` vérifie le dépôt et crée une release en brouillon. `npm run bump <version>` change la version de tout le monorepo.
