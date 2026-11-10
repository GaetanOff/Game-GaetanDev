# Gaetan Casino — game.gaetandev.fr

Plateforme de mini-jeux de casino **sans argent réel** : monnaie virtuelle gratuite, aucun achat, aucun retrait.

> 🚧 README provisoire (étape 1 : socle + authentification). La version complète — déploiement Docker sur
> `game.gaetandev.fr` et guide « Ajouter un nouveau jeu » — arrive à l'étape 5.

## Stack

Next.js 16 (App Router) · TypeScript strict · Tailwind CSS 4 · PostgreSQL 17 · Prisma 7 · Better Auth · Zod · Motion · Vitest

## Démarrage local

Prérequis : Node.js ≥ 24, Docker.

```bash
npm install
cp .env.example .env                 # puis remplacer BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run db:up                        # Postgres (5433), Postgres de test (5434), Mailpit (8025)
npm run db:migrate                   # applique les migrations
npm run db:seed                      # comptes de démo (voir prisma/seed.ts)
npm run dev                          # http://localhost:3000
```

- **Emails** (réinitialisation du mot de passe) : capturés par Mailpit → <http://localhost:8025>
- **Base de données** : `npm run db:studio`

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | Développement, build, production |
| `npm run typecheck` · `lint` · `test` | Vérifications |
| `npm run db:up` · `db:down` | Services Docker de dev |
| `npm run db:migrate` · `db:deploy` · `db:seed` · `db:studio` | Base de données |

## Variables d'environnement

Voir [.env.example](.env.example) : `APP_URL`, `DATABASE_URL`, `DATABASE_URL_TEST`, `BETTER_AUTH_SECRET`, `SMTP_*`, `MAIL_FROM`.
