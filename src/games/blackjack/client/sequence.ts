import type { BlackjackView } from "../engine/types";

/**
 * Calcule l'ordre d'apparition des cartes entre deux états (avant → après une
 * réponse du serveur), pour les distribuer une par une comme un vrai croupier.
 *
 * Clés : croupier = `d{index}` (stable quand la carte cachée est révélée) ;
 * joueur = `h{main}-{index}-{carte}` (une carte déplacée par un split change de clé).
 */
export const DEAL_STEP = 0.36;

export type DealSequence = {
  /** Délai d'arrivée (s) de chaque carte nouvellement distribuée. */
  deal: Record<string, number>;
  /** Cartes déplacées (split) : glissement court, sans venir du sabot. */
  moved: Set<string>;
  /** Délai de retournement de la carte cachée du croupier, s'il a lieu. */
  flipAt: number | null;
  /** Fin de toutes les animations (s) : moment d'afficher les résultats. */
  end: number;
  /** Instants (s) des sons de distribution. */
  dealSounds: number[];
};

export function handKey(hand: number, index: number, card: string) {
  return `h${hand}-${index}-${card}`;
}

export function computeSequence(prev: BlackjackView | null, next: BlackjackView | null, sameSession: boolean): DealSequence {
  const seq: DealSequence = { deal: {}, moved: new Set(), flipAt: null, end: 0, dealSounds: [] };
  if (!next) return seq;
  let t = 0;
  const push = (key: string) => {
    seq.deal[key] = t;
    seq.dealSounds.push(t);
    t += DEAL_STEP;
  };

  if (!prev || !sameSession) {
    // Nouvelle partie : joueur, croupier, joueur, croupier (cachée), puis le reste.
    const h0 = next.hands[0]!;
    const order: string[] = [];
    if (h0.cards[0]) order.push(handKey(0, 0, h0.cards[0]));
    order.push("d0");
    if (h0.cards[1]) order.push(handKey(0, 1, h0.cards[1]));
    order.push("d1");
    next.hands.forEach((h, hi) =>
      h.cards.forEach((c, ci) => {
        const k = handKey(hi, ci, c);
        if (!order.includes(k)) order.push(k);
      }),
    );
    order.forEach(push);
    if (next.dealer.revealed) {
      seq.flipAt = t;
      t += DEAL_STEP;
    }
    for (let i = 2; i < next.dealer.cards.length; i++) push(`d${i}`);
    seq.end = t + 0.25;
    return seq;
  }

  // Cartes du joueur déjà sur la table (pour repérer celles déplacées par un split).
  const before = new Map<string, number>();
  prev.hands.forEach((h) => h.cards.forEach((c) => before.set(c, (before.get(c) ?? 0) + 1)));
  const prevKeys = new Set(prev.hands.flatMap((h, hi) => h.cards.map((c, ci) => handKey(hi, ci, c))));
  const kept = new Map<string, number>();
  next.hands.forEach((h, hi) =>
    h.cards.forEach((c, ci) => {
      const k = handKey(hi, ci, c);
      if (prevKeys.has(k)) kept.set(c, (kept.get(c) ?? 0) + 1);
    }),
  );

  next.hands.forEach((h, hi) =>
    h.cards.forEach((c, ci) => {
      const k = handKey(hi, ci, c);
      if (prevKeys.has(k)) return;
      const available = (before.get(c) ?? 0) - (kept.get(c) ?? 0);
      if (available > 0) {
        seq.moved.add(k);
        kept.set(c, (kept.get(c) ?? 0) + 1);
      } else {
        push(k);
      }
    }),
  );

  if (next.dealer.revealed && !prev.dealer.revealed) {
    seq.flipAt = t;
    t += DEAL_STEP;
  }
  for (let i = prev.dealer.cards.length; i < next.dealer.cards.length; i++) push(`d${i}`);
  seq.end = t > 0 ? t + 0.2 : 0;
  return seq;
}
