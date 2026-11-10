/** Visuel de la carte du lobby : une pièce dorée sur fond violet. */
export function PileOuFaceCover() {
  return (
    <div className="flex size-full items-center justify-center bg-[radial-gradient(ellipse_at_50%_30%,#6d28d9,#1e1b4b_70%)]">
      <span className="flex size-[42%] max-h-32 max-w-32 items-center justify-center rounded-full border-4 border-gold-200 bg-[radial-gradient(circle_at_35%_30%,#fff2c7,#e6b450_55%,#8a5f14)] font-display text-4xl font-bold text-[#5c3f0b] shadow-glow-gold transition-transform duration-500 group-hover:rotate-y-180">
        ★
      </span>
    </div>
  );
}
