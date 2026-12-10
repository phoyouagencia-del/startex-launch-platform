import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  CalendarDays,
  Clapperboard,
  GraduationCap,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Radio,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "@/components/brand/Logo";
import { supabase } from "@/integrations/supabase/client";
import { trackPageView } from "@/lib/analytics";

const NAV_GROUPS = [
  {
    label: "Aprender",
    items: [
      { to: "/programas", label: "Programas", icon: Clapperboard },
      { to: "/lives", label: "Lives e Hot Seats", icon: Radio },
      { to: "/eventos", label: "Eventos", icon: CalendarDays },
      // Abas arquivadas temporariamente. Para reativar, importe MessagesSquare/Store de
      // lucide-react e descomente as linhas abaixo.
      // { to: "/comunidade", label: "Comunidade", icon: MessagesSquare },
      // { to: "/marketplace", label: "Marketplace", icon: Store },
    ],
  },
  {
    label: "Comprar",
    items: [
      { to: "/loja", label: "Loja", icon: ShoppingBag },
      { to: "/servicos", label: "Serviços", icon: Briefcase },
      { to: "/mural", label: "Mural de ofertas", icon: Megaphone },
    ],
  },
  {
    label: "Gerir e vender",
    items: [{ to: "/mestrra", label: "Mestrra", icon: GraduationCap }],
  },
  {
    label: "Conta",
    items: [
      { to: "/meus-produtos", label: "Minhas compras", icon: Package },
      { to: "/minha-conta", label: "Minha conta", icon: UserRound },
    ],
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const demo = import.meta.env.MODE === "demo";

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  async function handleSignOut() {
    setOpen(false);
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/entrar", replace: true });
  }

  const linkClass =
    "flex items-center gap-3 rounded-lg px-3 py-3 text-base font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";

  return (
    <div className="min-h-screen bg-background">
      {demo && (
        <div className="border-b border-primary/30 bg-primary/10 px-4 py-2 text-center text-xs font-medium text-primary">
          Modo demonstração local — dados fictícios. Todas as telas estão liberadas.
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-header/95 text-header-foreground shadow-sm backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-8">
          <Link to="/programas" aria-label="Ousados — programas">
            <Logo className="h-7 text-white sm:h-8" />
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Abrir menu"
                className="text-header-foreground hover:bg-white/10 hover:text-white"
              >
                <Menu className="size-6!" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 border-border bg-surface">
              <SheetHeader>
                <SheetTitle className="text-left font-display">Menu</SheetTitle>
              </SheetHeader>
              <nav className="mt-4 flex flex-col gap-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                      {group.label}
                    </p>
                    <div className="flex flex-col gap-1">
                      {group.items.map(({ to, label, icon: Icon }) => (
                        <Link
                          key={to}
                          to={to}
                          onClick={() => setOpen(false)}
                          className={linkClass}
                          activeProps={{ className: "bg-secondary text-foreground" }}
                        >
                          <Icon className="size-5 text-primary" /> {label}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
                <button onClick={handleSignOut} className={linkClass}>
                  <LogOut className="size-5" /> Sair
                </button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

export function PageContainer({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8 sm:py-10">{children}</div>;
}
