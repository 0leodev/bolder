"use client";

import { motion } from "framer-motion";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EarnActionButtonProps {
  onClick: () => void;
  label: string;
  loadingLabel?: string;
  disabled?: boolean;
  loading?: boolean;
}

export function EarnActionButton({
  onClick,
  label,
  loadingLabel,
  disabled = false,
  loading = false,
}: EarnActionButtonProps) {
  const isDisabled = disabled || loading;
  const isInactive = disabled && !loading;

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-[40px] bg-custom-dark p-1.5 border border-white/[0.05]"
    >
      <Button
        onClick={onClick}
        onPointerMove={handlePointerMove}
        disabled={isDisabled}
        className={`group relative w-full h-15 p-0 overflow-hidden rounded-[34px] border bg-card hover:bg-card text-lg font-bold tracking-[-0.015em] transition-transform duration-300 ease-out active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-100 ${
          isInactive
            ? "border-white/[0.06] text-muted-foreground"
            : "border-white/[0.08] text-foreground cursor-pointer"
        }`}
      >
        {!isDisabled && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background:
                "radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.09), transparent 70%)",
            }}
          />
        )}

        <span className="relative flex h-full w-full items-center pl-7 pr-[68px]">
          <span className="flex items-center gap-2">
            {loading && <Loader2 className="size-5 animate-spin" />}
            {loading ? loadingLabel ?? label : label}
          </span>
        </span>

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute right-0 top-0 flex h-full w-[58px] items-center justify-center ${
            isInactive ? "opacity-40" : loading ? "opacity-0" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <ArrowRight className="size-5 stroke-[2.25]" />
        </span>

        {!isDisabled && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-primary text-primary-foreground transition-[clip-path] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [clip-path:circle(24px_at_calc(100%-29px)_50%)] group-hover:[clip-path:circle(150%_at_calc(100%-29px)_50%)] group-focus-visible:[clip-path:circle(150%_at_calc(100%-29px)_50%)]"
          >
            <span
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{
                background:
                  "radial-gradient(200px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.28), transparent 70%)",
              }}
            />
            <span className="relative flex h-full w-full items-center pl-7 pr-[68px]">
              <span className="flex items-center gap-2">{label}</span>
            </span>
            <span className="absolute right-0 top-0 flex h-full w-[58px] items-center justify-center">
              <ArrowRight className="size-5 stroke-[2.25] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
            </span>
          </span>
        )}
      </Button>
    </motion.div>
  );
}
