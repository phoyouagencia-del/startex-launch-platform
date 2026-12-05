import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Eye, MousePointerClick, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { tabLabelForPath } from "@/lib/analytics";

type PageViewRow = {
  user_id: string | null;
  path: string;
  tab: string | null;
  created_at: string;
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const PERIOD_DAYS = 30;

function KpiCard({ icon: Icon, label, value }: { icon: typeof Eye; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 text-primary" />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}

export function AdminAnalytics() {
  const q = useQuery({
    queryKey: ["admin-page-views", PERIOD_DAYS],
    queryFn: async () => {
      const since = new Date(Date.now() - PERIOD_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("page_views")
        .select("user_id, path, tab, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as PageViewRow[];
    },
  });

  const stats = useMemo(() => {
    const rows = q.data ?? [];
    const tabCounts = new Map<string, number>();
    const users = new Set<string>();
    const heat: number[][] = Array.from({ length: 7 }, () => Array<number>(24).fill(0));

    for (const row of rows) {
      const label = row.tab || tabLabelForPath(row.path);
      tabCounts.set(label, (tabCounts.get(label) ?? 0) + 1);
      if (row.user_id) users.add(row.user_id);
      const date = new Date(row.created_at);
      if (!Number.isNaN(date.getTime())) {
        heat[date.getDay()]![date.getHours()]! += 1;
      }
    }

    const ranking = [...tabCounts.entries()].sort((a, b) => b[1] - a[1]);
    const total = rows.length;
    const top = ranking[0];
    const max = top?.[1] ?? 0;
    const heatMax = Math.max(1, ...heat.flat());

    return {
      total,
      uniqueUsers: users.size,
      tabs: ranking.length,
      topLabel: top?.[0] ?? "—",
      topCount: top?.[1] ?? 0,
      ranking,
      max,
      heat,
      heatMax,
    };
  }, [q.data]);

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-card p-5 text-sm">
        Não foi possível carregar os acessos.{" "}
        {String(q.error?.message ?? "").includes("page_views")
          ? "A tabela 'page_views' ainda não foi criada (rode o SQL de acessos no Supabase)."
          : "Tente novamente."}
      </div>
    );
  }

  if (stats.total === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
        <BarChart3 className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-display text-lg font-semibold">Nenhum acesso registrado ainda</p>
        <p className="mt-1 text-muted-foreground">
          Os acessos às abas aparecerão aqui conforme os usuários navegam pela plataforma.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Acessos por aba</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Dados dos últimos {PERIOD_DAYS} dias. Use para entender o que está funcionando de fato.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={Eye} label="Acessos totais" value={String(stats.total)} />
        <KpiCard icon={Users} label="Usuários únicos" value={String(stats.uniqueUsers)} />
        <KpiCard icon={MousePointerClick} label="Abas acessadas" value={String(stats.tabs)} />
        <KpiCard
          icon={BarChart3}
          label="Aba líder"
          value={stats.topLabel === "—" ? "—" : `${stats.topLabel} (${stats.topCount})`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4">
          <h3 className="font-semibold">Abas mais acessadas</h3>
          <div className="mt-3 space-y-1">
            {stats.ranking.map(([label, count], index) => {
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={label} className="py-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">
                      <span className="mr-2 text-muted-foreground">{index + 1}.</span>
                      {label}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {count} <span className="font-normal text-muted-foreground">({pct}%)</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${stats.max > 0 ? (count / stats.max) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h3 className="font-semibold">Mapa de calor por dia e horário</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Cada célula é uma hora do dia. Quanto mais escuro, mais acessos.
          </p>
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[560px]">
              <div className="flex items-center gap-1">
                <div className="w-10 shrink-0" />
                <div
                  className="grid flex-1"
                  style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))", gap: 2 }}
                >
                  {Array.from({ length: 24 }).map((_, hour) => (
                    <div key={hour} className="text-center text-[9px] text-muted-foreground">
                      {hour % 3 === 0 ? hour : ""}
                    </div>
                  ))}
                </div>
              </div>
              {WEEKDAYS.map((day, dayIndex) => (
                <div key={day} className="mt-1 flex items-center gap-1">
                  <div className="w-10 shrink-0 text-[10px] text-muted-foreground">{day}</div>
                  <div
                    className="grid flex-1"
                    style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))", gap: 2 }}
                  >
                    {(stats.heat[dayIndex] ?? []).map((count, hour) => {
                      const intensity = count === 0 ? 0 : 0.18 + 0.82 * (count / stats.heatMax);
                      return (
                        <div
                          key={hour}
                          title={`${day} ${String(hour).padStart(2, "0")}h — ${count} acesso(s)`}
                          className="h-4 rounded-[3px]"
                          style={{
                            backgroundColor:
                              count === 0
                                ? "rgba(148, 163, 184, 0.10)"
                                : `rgba(56, 189, 248, ${intensity.toFixed(3)})`,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2 text-[10px] text-muted-foreground">
            <span>Menos</span>
            {[0.1, 0.35, 0.55, 0.75, 0.95].map((alpha) => (
              <span
                key={alpha}
                className="size-3 rounded-[3px]"
                style={{ backgroundColor: `rgba(56, 189, 248, ${alpha})` }}
              />
            ))}
            <span>Mais</span>
          </div>
        </section>
      </div>
    </div>
  );
}
