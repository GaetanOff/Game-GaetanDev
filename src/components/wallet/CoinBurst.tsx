"use client";

import { motion } from "motion/react";
import { ChipIcon } from "@/components/ui/TokenAmount";

/** Gerbe de jetons dorés qui jaillit du centre (animation de gain). */
export function CoinBurst({ count = 14 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.3;
        const distance = 70 + ((i * 37) % 50);
        return (
          <motion.span
            key={i}
            className="absolute top-1/2 left-1/2"
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
            animate={{
              x: Math.cos(angle) * distance,
              y: [0, Math.sin(angle) * distance - 30, Math.sin(angle) * distance + 40],
              scale: [0.4, 1.15, 0.9],
              opacity: [1, 1, 0],
              rotate: (i % 2 ? 1 : -1) * 360,
            }}
            transition={{ duration: 1.1, ease: "easeOut", delay: (i % 4) * 0.03 }}
          >
            <ChipIcon className="size-5 drop-shadow-[0_0_6px_rgb(230_180_80/0.8)]" />
          </motion.span>
        );
      })}
    </div>
  );
}
