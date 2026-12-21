import logo4mei from "@/assets/4mei-logo-horizontal.png.asset.json";
import { cn } from "@/lib/utils";

export function Logo({
  variant = "horizontal",
  className,
}: {
  variant?: "horizontal" | "stacked";
  className?: string;
}) {
  const stacked = variant === "stacked";

  return (
    <span
      role="img"
      aria-label="4MEI — Escola de Empreendedores"
      className={cn("inline-flex shrink-0 items-center rounded-xl bg-header", stacked ? "p-4" : "p-1.5")}
    >
      <img
        src={logo4mei.url}
        alt=""
        width={1443}
        height={528}
        className={cn(stacked ? "h-auto w-60" : "h-8 w-auto", className)}
      />
    </span>
  );
}
