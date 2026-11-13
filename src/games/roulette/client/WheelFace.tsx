import { colorOf, WHEEL_ORDER } from "../engine/bets";

/** Angle (degrés) occupé par une case. */
export const POCKET_ANGLE = 360 / WHEEL_ORDER.length;

const FILL = { green: "#0f7a4f", red: "#b3122e", black: "#15161d" } as const;

const C = 200; // centre du viewBox 400×400

/**
 * Arrondi au millième : Math.cos/sin peuvent différer sur les derniers chiffres
 * entre Node (rendu serveur) et le navigateur, ce qui casserait l'hydratation.
 */
const round = (v: number) => Math.round(v * 1000) / 1000;

function polar(r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: round(C + r * Math.cos(rad)), y: round(C + r * Math.sin(rad)) };
}

function wedge(rIn: number, rOut: number, from: number, to: number) {
  const a = polar(rOut, from);
  const b = polar(rOut, to);
  const c = polar(rIn, to);
  const d = polar(rIn, from);
  return `M${a.x} ${a.y} A${rOut} ${rOut} 0 0 1 ${b.x} ${b.y} L${c.x} ${c.y} A${rIn} ${rIn} 0 0 0 ${d.x} ${d.y} Z`;
}

/**
 * Face de la roue (statique). Case i centrée sur l'angle i × POCKET_ANGLE,
 * mesuré depuis le haut dans le sens horaire. Composant pur : utilisable côté
 * serveur (visuel du lobby) comme côté client.
 */
export function WheelFace({ idPrefix = "wheel" }: { idPrefix?: string }) {
  return (
    <svg viewBox="0 0 400 400" className="size-full" aria-hidden="true">
      <defs>
        <radialGradient id={`${idPrefix}-wood`} cx="50%" cy="50%" r="50%">
          <stop offset="0.82" stopColor="#4a2814" />
          <stop offset="1" stopColor="#1c0d05" />
        </radialGradient>
        <radialGradient id={`${idPrefix}-cone`} cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#6b4a22" />
          <stop offset="0.6" stopColor="#3b240f" />
          <stop offset="1" stopColor="#1f1208" />
        </radialGradient>
        <linearGradient id={`${idPrefix}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2c7" />
          <stop offset="0.5" stopColor="#e6b450" />
          <stop offset="1" stopColor="#8a5f14" />
        </linearGradient>
      </defs>

      {/* Cuvette en bois et piste de la bille */}
      <circle cx={C} cy={C} r={198} fill={`url(#${idPrefix}-wood)`} />
      <circle cx={C} cy={C} r={186} fill="#0c0805" stroke={`url(#${idPrefix}-gold)`} strokeWidth="2" />

      {/* Cases */}
      {WHEEL_ORDER.map((n, i) => {
        const mid = i * POCKET_ANGLE;
        const from = mid - POCKET_ANGLE / 2;
        const to = mid + POCKET_ANGLE / 2;
        const label = polar(165, mid);
        return (
          <g key={n}>
            <path d={wedge(140, 182, from, to)} fill={FILL[colorOf(n)]} stroke="#d9b25f" strokeOpacity="0.55" strokeWidth="0.8" />
            <text
              x={label.x}
              y={label.y}
              fill="#f4f1ea"
              fontSize="13"
              fontWeight="700"
              fontFamily="var(--font-inter), sans-serif"
              textAnchor="middle"
              dominantBaseline="central"
              transform={`rotate(${mid} ${label.x} ${label.y})`}
            >
              {n}
            </text>
          </g>
        );
      })}

      {/* Séparateurs des poches (anneau intérieur) */}
      <circle cx={C} cy={C} r={140} fill="none" stroke={`url(#${idPrefix}-gold)`} strokeWidth="2.5" />
      {WHEEL_ORDER.map((_, i) => {
        const a = polar(140, i * POCKET_ANGLE - POCKET_ANGLE / 2);
        const b = polar(124, i * POCKET_ANGLE - POCKET_ANGLE / 2);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#d9b25f" strokeOpacity="0.7" strokeWidth="1.2" />;
      })}

      {/* Cône central, croisillon et moyeu */}
      <circle cx={C} cy={C} r={124} fill={`url(#${idPrefix}-cone)`} />
      {[0, 45, 90, 135].map((deg) => {
        const a = polar(92, deg);
        const b = polar(92, deg + 180);
        return <line key={deg} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={`url(#${idPrefix}-gold)`} strokeWidth="6" strokeLinecap="round" />;
      })}
      <circle cx={C} cy={C} r={30} fill={`url(#${idPrefix}-gold)`} stroke="#5c3f0b" strokeWidth="2" />
      <circle cx={C} cy={C} r={10} fill="#fff2c7" />
    </svg>
  );
}
