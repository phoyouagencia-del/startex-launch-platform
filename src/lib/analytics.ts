import { supabase } from "@/integrations/supabase/client";

const TAB_BY_PREFIX: { prefix: string; label: string }[] = [
  { prefix: "/programas", label: "Programas" },
  { prefix: "/lives", label: "Lives e Hot Seats" },
  { prefix: "/eventos", label: "Eventos" },
  { prefix: "/comunidade", label: "Comunidade" },
  { prefix: "/marketplace", label: "Marketplace" },
  { prefix: "/loja", label: "Loja" },
  { prefix: "/servicos", label: "Serviços" },
  { prefix: "/mestrra", label: "Mestrra" },
  { prefix: "/meus-produtos", label: "Minhas compras" },
  { prefix: "/minha-conta", label: "Minha conta" },
];

export function tabLabelForPath(path: string): string {
  const clean = path.split("?")[0] ?? path;
  const hit = TAB_BY_PREFIX.find((t) => clean === t.prefix || clean.startsWith(`${t.prefix}/`));
  if (hit) return hit.label;
  const first = clean.split("/").filter(Boolean)[0];
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "Início";
}

export function trackPageView(path: string): void {
  if (!path) return;
  const clean = path.split("?")[0] || path;
  if (clean.startsWith("/admin") || clean.startsWith("/entrar")) return;
  void supabase
    .from("page_views")
    .insert({ path: clean, tab: tabLabelForPath(clean) })
    .then(
      () => undefined,
      () => undefined,
    );
}
