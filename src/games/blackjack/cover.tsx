/** Visuel du blackjack pour le lobby : deux cartes en éventail sur le tapis. */

function MiniCard({ rank, suit, red, className }: { rank: string; suit: string; red?: boolean; className: string }) {
  const color = red ? "text-[#c81e3a]" : "text-[#111218]";
  return (
    <div
      className={`absolute flex h-[62%] aspect-[5/7] flex-col justify-between rounded-[10%] bg-[linear-gradient(160deg,#ffffff,#ece7dc)] p-[5%] shadow-[0_18px_30px_-12px_rgb(0_0_0/0.8),inset_0_0_0_1px_rgb(0_0_0/0.06)] transition-transform duration-500 ease-out ${color} ${className}`}
    >
      <span className="font-display text-[clamp(14px,2.2vw,22px)] leading-none font-bold">
        {rank}
        <span className="block text-[0.8em]">{suit}</span>
      </span>
      <span className="self-center text-[clamp(28px,5vw,48px)] leading-none">{suit}</span>
      <span className="rotate-180 self-end font-display text-[clamp(14px,2.2vw,22px)] leading-none font-bold">
        {rank}
        <span className="block text-[0.8em]">{suit}</span>
      </span>
    </div>
  );
}

function Chip({ className, color }: { className: string; color: string }) {
  return (
    <span
      className={`absolute size-[16%] rounded-full shadow-[0_6px_10px_-4px_rgb(0_0_0/0.8)] ${className}`}
      style={{
        background: `repeating-conic-gradient(${color} 0 30deg, #f4f1ea 30deg 45deg)`,
      }}
    >
      <span className="absolute inset-[18%] rounded-full border border-white/40" style={{ background: color }} />
    </span>
  );
}

export function BlackjackCover() {
  return (
    <div className="relative size-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,#16825f,#0b3d2e_55%,#05160f)]">
      {/* Arc du tapis */}
      <div className="absolute inset-x-[8%] top-[58%] h-[70%] rounded-[50%] border border-gold-400/35" />
      <p className="absolute inset-x-0 top-[70%] text-center font-display text-[clamp(9px,1.1vw,12px)] tracking-[0.35em] text-gold-200/70">
        BLACKJACK PAIE 3 : 2
      </p>
      <MiniCard rank="A" suit="♠" className="left-[30%] top-[12%] -rotate-12 group-hover:-translate-x-2 group-hover:-rotate-[16deg]" />
      <MiniCard rank="K" suit="♥" red className="left-[46%] top-[10%] rotate-[8deg] group-hover:translate-x-2 group-hover:rotate-[12deg]" />
      <Chip color="#c81e3a" className="left-[12%] top-[60%]" />
      <Chip color="#1f3fbf" className="left-[16%] top-[54%]" />
      <Chip color="#111218" className="right-[12%] top-[58%]" />
    </div>
  );
}
