import { WheelFace } from "./client/WheelFace";

/** Visuel de la carte du lobby : la roue penchée sur le tapis vert. */
export function RouletteCover() {
  return (
    <div className="relative size-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,#16825f,#0b3d2e_55%,#05160f)]">
      <div className="absolute top-1/2 left-1/2 aspect-square w-[62%] transition-transform duration-[1.6s] ease-out [transform:translate(-50%,-46%)_rotateX(38deg)] group-hover:[transform:translate(-50%,-46%)_rotateX(38deg)_rotate(160deg)]">
        <WheelFace idPrefix="cover-wheel" />
      </div>
    </div>
  );
}
