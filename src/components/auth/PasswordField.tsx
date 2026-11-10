"use client";

import { type ComponentProps, useState } from "react";
import { Field } from "@/components/ui/Field";

type PasswordFieldProps = Omit<ComponentProps<typeof Field>, "type" | "trailing">;

/** Champ mot de passe avec bouton « Afficher / Masquer ». */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-neon-cyan"
          aria-pressed={visible}
        >
          {visible ? "Masquer" : "Afficher"}
        </button>
      }
    />
  );
}
