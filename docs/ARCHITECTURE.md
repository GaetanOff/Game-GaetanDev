# Architecture

Ce document explique comment les morceaux s'emboîtent. Pour ajouter un jeu, le guide
[AJOUTER-UN-JEU.md](AJOUTER-UN-JEU.md) suffit : il n'est pas nécessaire de tout lire ici.

## Vue d'ensemble

```
Navigateur                                  Serveur Next.js                               PostgreSQL
──────────                                  ───────────────                               ──────────
Table du jeu (client)                       Route API générique
  useGameSession() ── POST /api/games/… ──►   apiRoute : origine, session, rate limit
                                              orchestrateur (src/server/games/runner.ts)
                                                ├─ moteur PUR du jeu (règles)
                                                ├─ portefeuille (solde + journal)   ──►  1 transaction SQL
                                                └─ statistiques
  ◄──────── { game: état public, balance } ───
```

Trois couches, chacune avec une seule responsabilité :

| Couche | Où | Rôle | Sait-elle parler à la base ? |
|---|---|---|---|
| **Moteur** | `src/games/<jeu>/engine` | Règles du jeu : état + action → nouvel état + mouvements de jetons | Non (fonctions pures, testables sans base) |
| **Orchestrateur** | `src/server/games/runner.ts` | Transactions, verrous, solde, journal, stats, idempotence | Oui |
| **Table** | `src/games/<jeu>/client` | Affichage, animations, sons | Non (appelle l'API) |

## Le contrat d'un jeu (`src/games/sdk`)

- `manifest.ts` : `GameManifest` (slug, nom, bornes de mise, règles affichées, visuel du lobby).
- `engine.ts` : `GameEngine<State, StartParams, Action, PublicState>` :
  - `stateSchema`, `startSchema`, `actionSchema` (Zod) ;
  - `start(params, ctx)` et `applyAction(state, action, ctx)` → `{ state, moves, finished, summary? }` ;
  - `toPublicState(state)` : ce que le client peut voir ;
  - `autoAction(state)` : action par défaut pour terminer une partie abandonnée.
- `module.ts` : `defineGame({ manifest, engine, Table, Summary? })` encapsule le moteur typé dans un moteur
  « runtime » qui **revalide** toutes les données brutes (corps de requête, JSON lu en base) avec les schémas
  Zod. Le typage reste strict sans `any` de bout en bout.
- `client/useGameSession.ts` : hook commun à toutes les tables (voir plus bas).
- `registry.ts` : la liste des jeux. **Seul fichier à modifier pour ajouter un jeu.**

## Déroulement d'une action

`POST /api/games/:slug/sessions/:id/actions` avec `{ action, expectedVersion, actionId }` :

1. `apiRoute` vérifie l'origine (anti-CSRF), la session et le débit (40 actions / 10 s).
2. Si `actionId` a déjà été traité, la réponse enregistrée est renvoyée telle quelle (**idempotence** : une
   requête renvoyée après une coupure réseau n'est jamais jouée deux fois).
3. L'action est validée par `actionSchema` (400 si mal formée).
4. Dans **une transaction** :
   - lecture de la partie (doit appartenir au joueur, être en cours, avoir la version attendue) ;
   - appel du moteur (400 `ILLEGAL_ACTION` si l'action est contraire aux règles) ;
   - `UPDATE game_session … WHERE version = attendue` (verrou optimiste : 409 si une autre requête est passée) ;
   - application des mouvements de jetons (422 `INSUFFICIENT_FUNDS` si un débit dépasse le solde) ;
   - si la partie est finie : résultat, résumé, statistiques ;
   - enregistrement de l'action et de sa réponse.
5. Toute erreur annule la transaction entière.

Le démarrage (`POST /api/games/:slug/sessions`) suit le même schéma. L'index unique partiel
`game_session(userId, gameSlug) WHERE status = 'ACTIVE'` empêche deux parties simultanées du même jeu.

## Portefeuille (`src/server/wallet/wallet.ts`)

- Seul code autorisé à modifier `user.balance`.
- Chaque mouvement = `UPDATE user SET balance = balance + x WHERE id = ? [AND balance >= -x]` + une ligne dans
  `wallet_transaction` avec le solde après mouvement, dans la même transaction.
- Garde-fous SQL : `CHECK (balance >= 0)`, `CHECK (amount <> 0)`, index unique partiel « un seul bonus de
  bienvenue par joueur ».
- Bonus quotidien : la condition « pas encore réclamé aujourd'hui (heure de Paris) » est dans l'`UPDATE` :
  impossible de le toucher deux fois, même en parallèle.

## Côté client : `useGameSession`

- **Une requête à la fois** (verrou synchrone) : le double clic est neutralisé avant même d'atteindre le réseau.
- **Rejeu réseau** : en cas d'échec réseau, la même action (même `actionId`) est renvoyée une fois.
- **Resynchronisation** : sur un conflit (409), l'état renvoyé par le serveur remplace l'état local ; au retour
  de la connexion ou de l'onglet, la partie est relue.
- **Solde en direct** : chaque réponse met à jour le solde affiché dans l'en-tête (`src/lib/live-balance.ts`).

## Authentification (`src/server/auth.ts`)

Better Auth avec l'adaptateur Prisma : email/mot de passe (scrypt), plugin pseudo, sessions en base (30 jours,
révocables), réinitialisation par email (lien valable 1 h, toutes les sessions fermées après), rate limiting
stocké en base. Les routes génériques de modification du compte (`/update-user`, `/delete-user`,
`/change-email`) sont fermées : le profil passe par une Server Action validée (`src/app/(platform)/profil`).
L'avatar est un identifiant de la galerie (`src/lib/avatars.ts`), jamais une URL.

## Données (`prisma/schema.prisma`)

| Table | Contenu |
|---|---|
| `user`, `session`, `account`, `verification`, `rate_limit` | Comptes (format Better Auth) + `balance`, `lastDailyBonusAt` |
| `wallet_transaction` | Journal immuable des mouvements de jetons |
| `game_session` | Une partie : état complet (JSON, jamais envoyé au client), version, mises, gains, résultat, résumé |
| `game_action` | Chaque action jouée et sa réponse (audit + idempotence) |
| `user_game_stats` | Statistiques agrégées par joueur et par jeu (mises à jour en fin de partie) |

## Choix notables

- **`cacheComponents` désactivé** : presque toutes les pages dépendent du joueur connecté ; elles sont donc
  rendues à la demande, sans risque de servir une donnée d'un autre joueur depuis un cache.
- **Sons synthétisés** (Web Audio API) : aucun fichier audio, aucune licence.
- **Cartes et jetons dessinés en code** (CSS/SVG) : aucune image externe.
- **Pas de Redis ni de WebSocket en V1** : non nécessaires pour des jeux solo contre la banque ; le rate limiter
  est derrière une interface remplaçable.
