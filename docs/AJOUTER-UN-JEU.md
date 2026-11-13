# Ajouter un nouveau jeu

Ce guide montre comment intégrer un jeu **sans modifier le cœur de la plateforme**, à partir d'un exemple
complet : un **pile ou face**. Son code, typé et testé, se trouve dans
[`docs/examples/pile-ou-face/`](examples/pile-ou-face/).

**Résultat** : une carte dans le lobby, une page `/jeux/pile-ou-face`, des mises débitées et des gains crédités
côté serveur, l'historique, les statistiques et le classement, le tout sans écrire une ligne de code de
plateforme.

---

## En bref : 3 étapes

```bash
# 1. Copier l'exemple comme point de départ
cp -r docs/examples/pile-ou-face src/games/pile-ou-face
```

```ts
// 2. L'enregistrer : src/games/registry.ts
import blackjack from "./blackjack";
import pileOuFace from "./pile-ou-face";              // ← ajouter

const MODULES: readonly GameModule[] = [blackjack, pileOuFace]; // ← ajouter
```

```bash
# 3. Vérifier
npm run typecheck && npm test && npm run dev   # puis ouvrir http://localhost:3000
```

Aucune migration de base n'est nécessaire : parties, actions, transactions et statistiques sont génériques
(identifiées par le `slug` du jeu).

La suite explique chaque fichier, pour écrire ton propre jeu.

---

## Ce que fait la plateforme pour toi

| La plateforme s'occupe de… | Le jeu s'occupe de… |
|---|---|
| Authentification, origine (CSRF), rate limiting | Les **règles** (moteur pur) |
| Validation des entrées avec **tes** schémas Zod | Décrire l'état, les actions, les paramètres de départ |
| Transactions SQL, verrou de version, idempotence | Dire quels jetons débiter / créditer (`moves`) |
| Solde, journal des transactions, solde insuffisant | Dire quand la partie est terminée (`finished`) |
| Une seule partie en cours par joueur et par jeu | Choisir ce que le joueur peut voir (`toPublicState`) |
| Statistiques, classements, historique, reprise après déconnexion | L'**affichage** (composant `Table`) |
| Carte du lobby et page du jeu | Le visuel du lobby (`Cover`) |

---

## Les fichiers d'un jeu

```
src/games/pile-ou-face/
├─ engine.ts        Règles (code serveur PUR : pas de base, pas de réseau, pas de Math.random)
├─ engine.test.ts   Tests unitaires du moteur
├─ manifest.ts      Nom, slug, bornes de mise, règles affichées, visuel du lobby
├─ cover.tsx        Visuel de la carte du lobby
├─ Table.tsx        Affichage de la partie (composant client)
└─ index.ts         Assemble le tout avec defineGame()
```

### 1. Le moteur — `engine.ts`

Le moteur implémente l'interface `GameEngine<État, ParamsDeDépart, Action, ÉtatPublic>`
([src/games/sdk/engine.ts](../src/games/sdk/engine.ts)) :

```ts
export const pileOuFaceEngine: GameEngine<PileOuFaceState, StartParams, never, PileOuFaceView> = {
  stateSchema,                // Zod : l'état complet stocké en base (revalidé à chaque lecture)
  startSchema,                // Zod : { bet, choice } envoyés par le client pour démarrer
  actionSchema: z.never(),    // Zod : actions possibles en cours de partie (aucune ici)

  start({ bet, choice }, ctx) {
    const result = ctx.rng.int(2) === 0 ? "PILE" : "FACE";   // ← TOUJOURS ctx.rng
    const won = result === choice;
    return {
      state: { bet, choice, result },
      moves: won
        ? [{ amount: -bet, reason: "Mise" }, { amount: bet * 2, reason: "Pièce gagnante" }]
        : [{ amount: -bet, reason: "Mise" }],
      finished: true,
      summary: { choice, result },          // affiché dans l'historique (optionnel)
    };
  },
  applyAction() { throw new GameRuleError("La partie se joue en un seul lancer."); },
  toPublicState(s) { return { ...s, won: s.result === s.choice, payout: … }; },
  autoAction() { return null; },
};
```

Les règles d'or :

1. **Pur** : pas d'accès à la base, au réseau, à l'heure ni à `Math.random`. Le hasard vient de `ctx.rng`
   (cryptographique en production, déterministe dans les tests).
2. **Les jetons sont des `moves`** : montant entier négatif = mise, positif = gain. La plateforme les applique
   dans une transaction : si le joueur n'a pas assez de jetons, rien n'est fait et il reçoit « Solde
   insuffisant ».
3. **Tout ce qui vient du client est validé** par `startSchema` / `actionSchema` avant d'atteindre ton code.
4. **Une action interdite lève `GameRuleError`** (ex. « doubler avec trois cartes ») : le joueur reçoit une
   erreur 400 avec ton message, et rien n'est modifié.
5. **`toPublicState` ne doit rien divulguer de secret** : le Blackjack y masque la carte cachée du croupier et
   le sabot. Tout ce que renvoie cette fonction part dans le navigateur.
6. **`autoAction`** renvoie l'action jouée automatiquement si le joueur abandonne une partie plus de 24 h (le
   Blackjack « reste »). Pour un jeu en un coup, `null`.

**Jeu en plusieurs étapes** : `start` renvoie `finished: false`, puis chaque action du joueur passe par
`applyAction(état, action, ctx)` qui renvoie le nouvel état, ses `moves` et `finished`. Inspire-toi du
Blackjack ([src/games/blackjack/engine/engine.ts](../src/games/blackjack/engine/engine.ts)) : `hit`, `stand`,
`double`… avec `actionSchema = z.discriminatedUnion("type", […])`.

### 2. Les tests — `engine.test.ts`

Le moteur étant pur, on le teste sans base ni serveur. Pour choisir le résultat, il suffit de fournir un
générateur truqué :

```ts
const ctx = (side: 0 | 1) => ({ rng: { int: () => side }, minBet: 10, maxBet: 5_000 });

it("bon choix : mise doublée", () => {
  const step = pileOuFaceEngine.start({ bet: 100, choice: "PILE" }, ctx(0));
  expect(netOf([step])).toBe(100);
});
```

`seededRng(graine)` et `netOf(étapes)` ([src/games/sdk/testing.ts](../src/games/sdk/testing.ts)) servent aux
tests statistiques (« ~50 % de victoires sur 10 000 lancers »).

### 3. Le manifeste — `manifest.ts`

```ts
export const pileOuFaceManifest = defineManifest({
  slug: "pile-ou-face",        // URL et clé en base : minuscules et tirets, ne plus jamais le changer
  name: "Pile ou face",
  tagline: "Un lancer, une chance sur deux.",
  description: "…",
  category: "autre",           // "cartes" | "table" | "machine" | "des" | "autre"
  minBet: 10,
  maxBet: 5_000,
  isNew: true,                 // badge « Nouveau » dans le lobby
  rules: ["…", "…"],           // affichées à côté de la table
  // footnote: "Raccourcis : …", // optionnel : note sous les règles
  Cover: PileOuFaceCover,      // visuel de la carte du lobby
});
```

`defineManifest` vérifie le slug et les bornes dès le démarrage. Les bornes servent à l'affichage : la
validation réelle de la mise est dans `startSchema`, qui reprend les mêmes constantes (`RULES`).

### 4. La table — `Table.tsx`

Un composant client (`"use client"`) qui reçoit `GameTableProps` (`slug`, `minBet`, `maxBet`, `initialGame`,
`initialBalance`) et s'appuie sur le hook de la plateforme :

```tsx
const { game, balance, pending, start, act } = useGameSession<PileOuFaceView>(slug, initialGame, initialBalance);

<Button loading={pending} onClick={() => start({ bet, choice })}>Lancer la pièce</Button>
// en cours de partie (jeu en plusieurs étapes) : act({ type: "hit" })
```

`useGameSession` gère pour toi l'appel à l'API, l'anti double-clic, le rejeu en cas de coupure réseau, la
resynchronisation sur conflit, les messages d'erreur (solde insuffisant…) et la mise à jour du solde affiché
dans l'en-tête. `game.state` contient **exactement** ce que renvoie ton `toPublicState`.

**Jeu en un coup avec une animation de résultat** (roue, rouleaux, pièce…) : le serveur répond avant la fin de
l'animation. Pour ne pas dévoiler le gain dans le solde avant que le joueur ne voie le résultat, passe
`{ deferPayout: true }` en 4ᵉ argument et appelle `revealPayout()` quand l'animation se termine (exemple :
[la roulette](../src/games/roulette/client/RouletteTable.tsx)).

Réutilise le design system : `Button`, `Card`, `TokenAmount` (`src/components/ui`), `playSound("win")`
(`src/lib/sound.ts`), les couleurs `gold-*`, `neon-*`, `felt-*`. La table ne décide jamais du résultat : elle
anime ce que le serveur a tiré (ici, la pièce tourne puis s'arrête sur `view.result`).

### 5. L'assemblage — `index.ts`

```ts
export default defineGame({
  manifest: pileOuFaceManifest,
  engine: pileOuFaceEngine,
  Table: PileOuFaceTable,
  // Summary: PileOuFaceSummary,   // optionnel : détail de la partie dans « Mes parties »
});
```

`defineGame` vérifie à la compilation que la table attend bien l'état public du moteur.

### 6. L'enregistrement — `src/games/registry.ts`

```ts
const MODULES: readonly GameModule[] = [blackjack, pileOuFace];
```

C'est la seule modification hors du dossier du jeu. Le lobby, la page `/jeux/pile-ou-face`, l'API, l'historique
et les statistiques l'utilisent automatiquement.

---

## Liste de vérification

- [ ] `npm run typecheck` et `npm run lint` passent.
- [ ] Les tests du moteur couvrent chaque règle et chaque cas de gain ou de perte.
- [ ] Aucune information secrète dans `toPublicState` (cartes cachées, résultat futur, graine…).
- [ ] Les `moves` sont des entiers ; la somme des gains possibles est bornée et voulue.
- [ ] `startSchema` borne la mise (`min`/`max`) et refuse les valeurs inattendues.
- [ ] `autoAction` termine toujours une partie (le tester en boucle, comme le Blackjack).
- [ ] La table est utilisable sur mobile (375 px de large) et le son passe par `playSound`.
- [ ] Le jeu apparaît dans le lobby, une partie se joue, le solde et « Mes parties » se mettent à jour.

Pour retirer un jeu « Bientôt disponible » du lobby une fois développé : supprimer sa ligne dans
`src/games/upcoming.ts`.
