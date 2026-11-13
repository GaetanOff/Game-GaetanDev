# Gaetan Casino — game.gaetandev.fr

Plateforme de mini-jeux de casino **sans argent réel** : les joueurs utilisent une monnaie virtuelle gratuite
(10 000 jetons à l'inscription, 1 000 par jour), sans aucun achat ni retrait.

La plateforme complète (comptes, portefeuille, lobby, classement, profils, historique) et deux jeux : le
**Blackjack** et la **Roulette européenne**. L'architecture est conçue pour ajouter d'autres jeux sans toucher au cœur :
voir [docs/AJOUTER-UN-JEU.md](docs/AJOUTER-UN-JEU.md).

---

## Sommaire

1. [Stack](#stack)
2. [Fonctionnalités](#fonctionnalités)
3. [Démarrage en local](#démarrage-en-local)
4. [Variables d'environnement](#variables-denvironnement)
5. [Tests et qualité](#tests-et-qualité)
6. [Déploiement sur game.gaetandev.fr](#déploiement-sur-gamegaetandevfr)
7. [Exploitation](#exploitation-mises-à-jour-sauvegardes-logs)
8. [Architecture et sécurité](#architecture-et-sécurité)
9. [Arborescence](#arborescence)

---

## Stack

| Domaine | Choix |
|---|---|
| Application | **Next.js 16** (App Router, route handlers, Server Actions), **React 19**, **TypeScript strict** |
| Style | **Tailwind CSS 4** (jetons de thème dans `src/app/globals.css`), **Motion** pour les animations |
| Données | **PostgreSQL 17** + **Prisma 7** (adaptateur `pg`) |
| Authentification | **Better Auth** : email/mot de passe, pseudo, sessions en base, scrypt, rate limiting |
| Validation | **Zod 4**, côté serveur pour toute entrée |
| Tests | **Vitest** : tests unitaires + tests d'intégration sur une vraie base Postgres |
| Déploiement | **Docker Compose** : Caddy (HTTPS automatique) + application + PostgreSQL |

## Fonctionnalités

- **Comptes** : inscription (pseudo, email, mot de passe), connexion par email ou pseudo, déconnexion,
  mot de passe oublié par email, profil (pseudo, avatar parmi 16, changement de mot de passe, déconnexion des
  autres appareils).
- **Monnaie virtuelle** : 10 000 jetons de bienvenue, bonus quotidien de 1 000 jetons (jour calendaire, heure
  de Paris), historique de toutes les transactions.
- **Lobby** : cartes des jeux, emplacements « Bientôt disponible », top 5 des joueurs.
- **Blackjack** : 6 jeux, blackjack payé 3:2, croupier qui reste sur 17 (S17) et vérifie son blackjack,
  assurance 2:1, double (y compris après split), split jusqu'à 4 mains. Animations, sons désactivables,
  raccourcis clavier, reprise de la partie après une déconnexion.
- **Roulette européenne** : un seul zéro, tapis complet (pleins, chevaux, transversales, carrés, sixains, trios et
  premier carré avec le zéro, douzaines, colonnes, chances simples), paiements de 35:1 à 1:1, roue et bille
  animées, derniers numéros, annuler / effacer / doubler les mises, tapis vertical sur mobile.
- **Social** : classements (solde, gains nets, plus gros gain), profils publics avec statistiques (parties,
  taux de victoire, plus gros gain), historique détaillé de ses parties.

---

## Démarrage en local

**Prérequis** : Node.js ≥ 24 et Docker (Docker Desktop sous Windows ou macOS).

```bash
git clone <url-du-depot> game-gaetandev && cd game-gaetandev
npm install                    # installe les dépendances et génère le client Prisma
cp .env.example .env           # puis remplacer BETTER_AUTH_SECRET (voir ci-dessous)
npm run db:up                  # Postgres (5433), Postgres de test (5434), Mailpit (1025/8025)
npm run db:migrate             # crée les tables
npm run db:seed                # (optionnel) comptes de démo, voir prisma/seed.ts
npm run dev                    # http://localhost:3000
```

Générer un secret : `openssl rand -base64 32`, ou sans OpenSSL :
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

- **Emails** : en local, tous les emails (réinitialisation du mot de passe) sont capturés par **Mailpit** :
  <http://localhost:8025>.
- **Base de données** : `npm run db:studio` ouvre Prisma Studio.
- **Arrêter les services** : `npm run db:down` (les données sont conservées dans un volume Docker).

### Scripts npm

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` · `npm start` | Build et démarrage en mode production |
| `npm run typecheck` · `npm run lint` | Vérification des types et lint |
| `npm test` | Tests unitaires (moteurs de jeu, validation, utilitaires) |
| `npm run test:integration` | Tests d'intégration sur la base de test (`db:up` requis) |
| `npm run db:up` · `db:down` | Démarre / arrête les services Docker de dev |
| `npm run db:migrate` | Crée et applique une migration (développement) |
| `npm run db:deploy` | Applique les migrations existantes (production) |
| `npm run db:seed` · `db:studio` | Données de démo · interface de la base |

---

## Variables d'environnement

En local : `.env` (modèle : [.env.example](.env.example)). En production : `.env.production` (modèle :
[.env.production.example](.env.production.example)). Les deux fichiers réels sont ignorés par git.

| Variable | Obligatoire | Description |
|---|---|---|
| `APP_URL` | oui | URL publique, sans slash final. Prod : `https://game.gaetandev.fr`. Sert aussi à la vérification d'origine (CSRF). |
| `DATABASE_URL` | oui | Connexion PostgreSQL. Prod : `postgresql://casino:<mdp>@db:5432/casino` |
| `DATABASE_URL_TEST` | tests | Base des tests d'intégration (locale uniquement, le script refuse toute autre) |
| `BETTER_AUTH_SECRET` | oui | Secret de signature des sessions, **32 caractères minimum** |
| `SMTP_HOST` · `SMTP_PORT` | oui | Serveur d'envoi des emails |
| `SMTP_SECURE` | non | `true` pour du TLS direct (port 465), `false` pour STARTTLS (587) ou Mailpit |
| `SMTP_USER` · `SMTP_PASSWORD` | selon SMTP | Identifiants SMTP (vides pour Mailpit) |
| `MAIL_FROM` | oui | Expéditeur, ex. `Gaetan Casino <no-reply@gaetandev.fr>` |
| `DOMAIN` | prod | Domaine servi par Caddy (défaut : `game.gaetandev.fr`) |
| `POSTGRES_USER` · `POSTGRES_PASSWORD` · `POSTGRES_DB` | prod | Création de la base par le conteneur PostgreSQL |

Les variables sont validées au premier accès (`src/server/env.ts`) : une valeur manquante produit une erreur
explicite au démarrage plutôt qu'un comportement silencieux.

---

## Tests et qualité

```bash
npm run typecheck && npm run lint
npm test                    # ~90 tests unitaires
npm run test:integration    # ~40 tests sur PostgreSQL (npm run db:up avant)
```

Ce qui est couvert :

- **Moteur Blackjack** : chaque règle (3:2, S17, peek, assurance, double, split, As splittés, 4 mains max),
  validation des entrées, absence de fuite de la carte cachée, et **3 000 parties aléatoires** (aucune partie
  infinie, aucune carte en trop, gains bornés).
- **Moteur Roulette** : nombre exact d'emplacements du tapis, paiement de chaque type de mise, **avantage maison
  de 1/37 vérifié sur chacune des 157 mises**, zéro et chances simples, validation, équité sur 37 000 lancers.
- **Portefeuille** : débits, crédits, tout-ou-rien, montants invalides, **25 mises simultanées** sur un même
  solde, bonus de bienvenue et quotidien appelés en parallèle (une seule fois crédités).
- **Orchestrateur de parties** : solde insuffisant, double démarrage, même action rejouée 5 fois en parallèle,
  actions concurrentes, version périmée, partie d'un autre joueur, partie abandonnée, conservation des jetons
  sur 40 parties.
- **Social** : classements (ex-aequo, position hors top), profils, historique paginé.

---

## Déploiement sur game.gaetandev.fr

L'architecture de production tient dans [docker-compose.yml](docker-compose.yml) :

```
Internet ──► caddy (80/443, HTTPS Let's Encrypt) ──► app (Next.js, port 3000) ──► db (PostgreSQL)
                                                     ▲
                                  migrate (prisma migrate deploy, avant chaque démarrage)
```

La base est sur un réseau Docker **interne** : elle n'est pas exposée et n'a pas d'accès Internet.

### 1. Préparer le VPS (une fois)

Un VPS Linux (Debian/Ubuntu, 1 vCPU / 2 Go de RAM suffisent pour démarrer) :

```bash
# Docker + plugin compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # puis se reconnecter

# Pare-feu : SSH + HTTP + HTTPS uniquement
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw allow 443/udp && sudo ufw enable
```

### 2. DNS

Chez le registrar de `gaetandev.fr`, créer un enregistrement **A** `game` → IP du VPS (et **AAAA** si IPv6).
Vérifier la propagation : `dig +short game.gaetandev.fr`. Caddy a besoin que le DNS pointe vers le serveur et que
les ports 80/443 soient ouverts pour obtenir le certificat.

> Si le VPS héberge déjà un reverse proxy (Nginx, Traefik) sur 80/443 : supprimer le service `caddy` du
> compose, publier le port de l'app (`ports: ["127.0.0.1:3000:3000"]`) et ajouter un bloc `proxy_pass` vers
> `127.0.0.1:3000`. Ce proxy doit **remplacer** l'en-tête `X-Forwarded-For` par l'IP du client
> (`proxy_set_header X-Forwarded-For $remote_addr;`), sur lequel s'appuie le rate limiting.

### 3. Installer l'application

```bash
sudo mkdir -p /opt/game-gaetandev && sudo chown $USER /opt/game-gaetandev
git clone <url-du-depot> /opt/game-gaetandev && cd /opt/game-gaetandev

cp .env.production.example .env.production
nano .env.production          # renseigner TOUTES les valeurs « remplace-moi »
chmod 600 .env.production
```

Valeurs à générer : `openssl rand -hex 24` pour le mot de passe PostgreSQL (à reporter **à l'identique** dans
`POSTGRES_PASSWORD` et dans `DATABASE_URL`), `openssl rand -base64 32` pour `BETTER_AUTH_SECRET`. Pour le SMTP,
n'importe quel fournisseur convient (celui de l'hébergeur, Brevo, Resend, Mailjet…).

### 4. Lancer

```bash
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production ps        # app « healthy », migrate « exited (0) »
curl -s https://game.gaetandev.fr/api/health          # {"status":"ok"}
```

Au premier démarrage, Caddy obtient le certificat HTTPS en quelques secondes. La commande `up` construit les
images, attend que PostgreSQL soit prêt, applique les migrations (service `migrate`), puis démarre l'application.

---

## Exploitation (mises à jour, sauvegardes, logs)

**Mettre à jour** (les migrations sont appliquées automatiquement) :

```bash
cd /opt/game-gaetandev && git pull
docker compose --env-file .env.production up -d --build
docker image prune -f
```

**Logs** :

```bash
docker compose --env-file .env.production logs -f app      # application
docker compose --env-file .env.production logs -f caddy    # HTTPS / accès
```

**Sauvegardes** : [scripts/backup-db.sh](scripts/backup-db.sh) produit un dump compressé dans `backups/` et
conserve 14 jours d'historique. Planifier chaque nuit avec `crontab -e` :

```
0 4 * * * cd /opt/game-gaetandev && ./scripts/backup-db.sh >> backups/backup.log 2>&1
```

Pensez à copier régulièrement `backups/` hors du serveur (rsync, stockage objet).

**Restaurer** une sauvegarde :

```bash
gunzip -c backups/casino_AAAA-MM-JJ_HHMM.sql.gz | \
  docker compose --env-file .env.production exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

**Points d'attention** :

- Une seule instance de l'application : le rate limiting des routes de jeu est en mémoire. Pour plusieurs
  instances, implémenter l'interface `RateLimiter` (`src/server/rate-limit.ts`) avec Redis.
- Le volume `caddy-data` contient les certificats : ne pas le supprimer, sinon Let's Encrypt peut limiter
  les nouvelles demandes.
- Ne jamais lancer `npm run db:seed` en production (le script le refuse de toute façon).

---

## Architecture et sécurité

Le détail est dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). En résumé :

- **Le client ne décide de rien.** Chaque jeu est un *moteur pur* exécuté sur le serveur : il reçoit l'état et
  l'action, renvoie le nouvel état et les mouvements de jetons. Le navigateur ne reçoit que l'état public (la
  carte cachée du croupier et le sabot ne quittent jamais le serveur). Les cartes sont tirées avec
  `crypto.randomInt`.
- **Jetons** : un seul service modifie les soldes, dans la même transaction SQL que l'écriture au journal. Un
  débit est un `UPDATE … WHERE balance >= montant`, et des contraintes SQL interdisent tout solde négatif.
- **Concurrence et double clic** : une seule partie active par jeu et par joueur (index unique partiel),
  verrou optimiste par numéro de version, identifiant unique par action (rejouable sans risque), verrou côté
  client.
- **Authentification** : mots de passe hachés (scrypt), sessions en base révocables, réinitialisation par lien
  à usage unique valable 1 h, tentatives de connexion limitées (10 par 5 min et par IP).
- **CSRF** : cookies `SameSite=Lax`, vérification de l'en-tête `Origin` sur toutes les routes qui modifient des
  données (Better Auth, Server Actions, API de jeu).
- **Entrées** : validées avec Zod côté serveur, corps de requête limités à 4 Ko, redirections de connexion
  limitées aux chemins internes.

---

## Arborescence

```
├─ docker/Caddyfile              Reverse proxy HTTPS
├─ docker-compose.yml            Production (caddy + app + migrate + db)
├─ docker-compose.dev.yml        Développement (db, db-test, mailpit)
├─ Dockerfile                    Image multi-étapes (runner, migrator)
├─ docs/
│  ├─ ARCHITECTURE.md
│  ├─ AJOUTER-UN-JEU.md          Tutoriel pas à pas
│  └─ examples/pile-ou-face/     Jeu d'exemple complet, typé et testé
├─ prisma/                       Schéma, migrations, données de démo
├─ scripts/backup-db.sh
├─ src/
│  ├─ app/                       Pages (auth, lobby, jeux, classement…) et routes API
│  ├─ components/                Design system (ui/) et composants de la plateforme
│  ├─ config/                    Paramètres de l'économie
│  ├─ games/
│  │  ├─ sdk/                    Contrat des jeux, hook client, outils de test
│  │  ├─ registry.ts             ← une ligne par jeu
│  │  ├─ blackjack/              Le module Blackjack (moteur, table, résumé)
│  │  └─ roulette/               Le module Roulette (table des mises, moteur, roue, tapis)
│  ├─ lib/                       Utilitaires partagés client/serveur
│  └─ server/                    Code serveur uniquement (auth, portefeuille, parties, social)
└─ tests/integration/            Tests sur PostgreSQL
```
