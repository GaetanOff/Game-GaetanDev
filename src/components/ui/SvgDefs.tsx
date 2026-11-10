/**
 * Dégradés SVG partagés, déclarés une seule fois dans le layout racine.
 * Ne pas mettre `display:none` : un dégradé dans un élément masqué ne s'affiche
 * plus nulle part. D'où la taille nulle + position absolue.
 */
export function SvgDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }} focusable="false">
      <defs>
        <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2c7" />
          <stop offset="0.45" stopColor="#e6b450" />
          <stop offset="1" stopColor="#8a5f14" />
        </linearGradient>
        <linearGradient id="g-neon" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#22e3ff" />
          <stop offset="1" stopColor="#ff3dbb" />
        </linearGradient>
      </defs>
    </svg>
  );
}
