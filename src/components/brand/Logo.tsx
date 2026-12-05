import { cn } from "@/lib/utils";

import iconAsset from "@/assets/ousados-pro-icon.png.asset.json";

const icon = { url: iconAsset.url };

function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-display font-extrabold lowercase leading-none tracking-tight text-foreground",
        className,
      )}
    >
      ousados
      <span
        aria-hidden
        className="ml-[0.05em] inline-block h-[0.19em] w-[0.19em] rounded-full bg-primary"
      />
    </span>
  );
}

function ProBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[1.6em] shrink-0 items-center justify-center rounded-full bg-primary px-[0.7em] font-display text-[0.34em] font-bold uppercase leading-none text-primary-foreground",
        className,
      )}
    >
      {/* tracking adds space after the last letter; the negative margin cancels it so the text sits centered */}
      <span className="mr-[-0.14em] block translate-y-[0.04em] tracking-[0.14em]">Pro</span>
    </span>
  );
}

export function Logo({
  variant = "horizontal",
  className,
}: {
  variant?: "horizontal" | "stacked";
  className?: string;
}) {
  if (variant === "stacked") {
    return (
      <span
        role="img"
        aria-label="Ousados PRO — Comunidade de Empreendedores"
        className={cn(
          "inline-flex w-max flex-col items-center gap-[0.32em] text-4xl",
          className,
        )}
      >
        <img src={icon.url} alt="" width={298} height={338} className="h-[2.1em] w-auto" />
        <span className="flex items-end gap-[0.12em]">
          <Wordmark />
          <ProBadge className="mb-[0.5em]" />
        </span>
        <span className="text-[0.26em] font-medium uppercase tracking-[0.18em] text-foreground/80">
          Comunidade de Empreendedores
        </span>
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label="Ousados PRO — Comunidade de Empreendedores"
      className={cn("inline-flex h-9 items-center gap-2 text-2xl", className)}
    >
      <img src={icon.url} alt="" width={298} height={338} className="h-full w-auto" />
      <span className="flex items-end gap-[0.12em]">
        <Wordmark />
        <ProBadge className="mb-[0.5em]" />
      </span>
    </span>
  );
}
