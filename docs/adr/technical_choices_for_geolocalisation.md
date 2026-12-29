# ADR 0001 — Géolocalisation, géocodage et confidentialité

- **Statut :** Accepté
- **Date :** 19/12/2026
- **Ticket :** CRENO-GEO-01
- **Portée :** mobile Expo, API Express, base MySQL/Prisma

## Contexte

Les studios ne stockent actuellement que leur adresse textuelle (`address`, `postalCode`, `city`). Pour afficher les cours proches et calculer des distances, l’application a besoin :

- de la position de l’utilisateur ;
- des coordonnées géographiques des studios ;
- d’un contexte lisible autour de la position utilisateur ;
- de règles claires concernant la confidentialité.

L’application mobile utilise Expo SDK 58 et doit rester compatible avec le web. L’API est une API Express avec Prisma et MySQL.

## Décision

### 1. Position de l’utilisateur

- Utiliser **`expo-location`** pour acquérir la position.
- Demander la position **une seule fois au démarrage à froid de l’application**, ou après une action explicite de l’utilisateur.
- Ne pas rafraîchir automatiquement la position lors des retours au premier plan.
- Ne pas utiliser de suivi continu (`watchPosition`) ni de géolocalisation en arrière-plan.
- Utiliser **`Accuracy.High`** pour cette acquisition ponctuelle.
- Appliquer un **timeout de 8 secondes** (étendu à 30 secondes sur le web, où la première acquisition du navigateur peut être plus lente ; l’utilisateur peut toujours interrompre via « Tous les cours »).
- En cas d’échec, utiliser la dernière position connue si elle est récente et fiable, sinon proposer la saisie manuelle d’une ville ou d’une adresse.
- Ne jamais bloquer l’accès au catalogue si la permission est refusée ou si la position est indisponible.

### 2. Géocodage

Tout le géocodage est effectué **côté API**, jamais directement depuis le mobile.

- **Géocodage** : transformation d’une adresse de studio en latitude/longitude. Il sera implémenté dans CRENO-GEO-04.
- **Géocodage inversé** : transformation de coordonnées en contexte lisible (ville, code postal, quartier). Il sera implémenté dans CRENO-GEO-03.

Le fournisseur retenu pour le MVP est **Nominatim / OpenStreetMap**, derrière une interface `GeocodingProvider` afin de pouvoir changer de fournisseur sans modifier les contrôleurs.

Contraintes d’utilisation de Nominatim :

- requêtes uniquement côté serveur ;
- `User-Agent` identifiable décrivant l’application ;
- débit maximal de **1 requête par seconde** ;
- mise en cache systématique ;
- pas d’autocomplétion ni de requêtes massives en parallèle.

### 3. Calcul des distances

- Le filtrage et le tri des cours utilisent les **coordonnées réelles** et une formule de Haversine.
- Aucun arrondi à 1 km n’est appliqué pour le calcul de distance.
- Les coordonnées transmises à l’API pour le calcul sont utilisées uniquement pendant la requête et ne sont ni persistées ni journalisées.

### 4. Cache du géocodage inversé

- Les coordonnées sont arrondies à **3 décimales** (environ 110 m) avant l’envoi au service de géocodage inversé et avant la mise en cache.
- Le cache est indexé par ces coordonnées arrondies.
- Durée de vie du cache : **24 heures**.
- Le libellé obtenu sert uniquement à l’affichage du contexte ; il ne sert jamais au filtrage ni au calcul de distance.

### 5. Confidentialité

- Aucune permission de localisation en arrière-plan.
- Aucun stockage permanent de la position de l’utilisateur, ni en base de données, ni dans un stockage local persistant.
- La position exacte reste en mémoire pendant la session.
- Aucun log contenant des coordonnées précises.
- Les messages de permission doivent expliquer clairement l’usage de la position.
- Les coordonnées des studios sont considérées comme des données professionnelles d’établissement et sont stockées en base.

## Conséquences

### Positives

- Comportement identique sur iOS, Android et web.
- Aucune clé de géocodage exposée dans l’application mobile.
- Résultats cohérents entre les studios et le contexte utilisateur.
- Géocodage des studios testable, cacheable et idempotent.
- Position utilisateur peu fréquente, donc impact limité sur la batterie.
- Politique de confidentialité simple : pas de suivi, pas de stockage durable.

### Négatives et limites

- Dépendance à la disponibilité et aux limites d’usage de Nominatim.
- Le géocodage inversé nécessite un appel réseau supplémentaire, mais il est mis en cache.
- La position n’étant pas rafraîchie automatiquement, elle peut devenir obsolète lors d’une longue session. Ce cas est accepté : l’utilisateur peut saisir une adresse manuellement.
- La précision réelle dépend du GPS et des conditions matérielles, même avec `Accuracy.High`.

### Mesures de repli

- Saisie manuelle d’une ville ou d’une adresse si la position est refusée ou indisponible.
- Utilisation de la dernière position connue si elle est récente.
- Cache du géocodage inversé pour limiter les appels.
- Interface `GeocodingProvider` pour basculer vers Mapbox ou Google si nécessaire.

## Alternatives écartées

- **Géocodage natif iOS/Android via `expo-location`** : résultats variables selon la plateforme, pas de support fiable sur le web, inadapté au géocodage batch des studios.
- **Géocodage côté mobile** : clé API à embarquer, incohérences entre plateformes, logique métier dupliquée.
- **Mapbox ou Google dès le MVP** : bonne qualité et meilleur SLA, mais clé API, coût et conditions de cache à gérer. Ces options restent possibles derrière `GeocodingProvider`.
- **Géolocalisation continue ou en arrière-plan** : impact batterie et risque de confidentialité, sans bénéfice pour le besoin actuel.
- **Arrondi à 1 km pour le calcul de distance** : rejeté, car il empêcherait de distinguer correctement des studios proches. L’arrondi est réservé au cache du libellé de contexte.

## Suivi

- **GEO-02** : permissions, acquisition ponctuelle, états et repli manuel.
- **GEO-03** : géocodage inversé côté API et cache.
- **GEO-04** : coordonnées des studios, migration Prisma et géocodage idempotent.
- **GEO-05** : paramètres `lat`, `lng`, `radiusKm` et tri par distance.
- **GEO-06** : affichage cartographique du contexte.
