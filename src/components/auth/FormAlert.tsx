import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function FormAlert({ tone = "error", children }: { tone?: "error" | "success"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-sm",
        tone === "error" ? "border-danger/40 bg-danger/10 text-[#ffc2cd]" : "border-success/40 bg-success/10 text-[#b5f5dc]",
      )}
    >
      {children}
    </div>
  );
}
