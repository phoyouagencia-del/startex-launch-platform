import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Briefcase, FilterX, MapPin, MessageCircle, Search, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BRAZIL_UFS,
  communityDisplayName,
  communityFilterOptions,
  filterCommunityMembers,
  initials,
  normalizeEstadoUf,
  normalizeSearchText,
  profileLocation,
  profileSegments,
  type CommunityProfile,
} from "@/lib/community";
import { cn } from "@/lib/utils";

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

type Props = {
  members: CommunityProfile[];
  currentUserId: string | null | undefined;
  loading: boolean;
  onStartConversation: (member: CommunityProfile) => void;
};

export function CommunityMemberSearch({
  members,
  currentUserId,
  loading,
  onStartConversation,
}: Props) {
  const [query, setQuery] = useState("");
  const [areaAtuacao, setAreaAtuacao] = useState("");
  const [profissao, setProfissao] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");

  const options = useMemo(() => communityFilterOptions(members), [members]);
  const areaOptions = useMemo(() => {
    if (!areaAtuacao || options.areas.includes(areaAtuacao)) return options.areas;
    return [...options.areas, areaAtuacao].sort((a, b) =>
      a.localeCompare(b, "pt-BR", { sensitivity: "base" }),
    );
  }, [areaAtuacao, options.areas]);

  const filtered = useMemo(
    () => filterCommunityMembers(members, { query, areaAtuacao, profissao, cidade, estado }),
    [members, query, areaAtuacao, profissao, cidade, estado],
  );

  const stats = useMemo(() => {
    const segments = new Set<string>();
    const estados = new Set<string>();
    for (const person of filtered) {
      for (const segment of profileSegments(person)) {
        segments.add(normalizeSearchText(segment));
      }
      const uf = normalizeEstadoUf(person.estado);
      if (uf) estados.add(uf);
    }
    return { segments: segments.size, estados: estados.size };
  }, [filtered]);

  const hasFilters = Boolean(
    query.trim() || areaAtuacao || profissao.trim() || cidade.trim() || estado,
  );

  function clearFilters() {
    setQuery("");
    setAreaAtuacao("");
    setProfissao("");
    setCidade("");
    setEstado("");
  }

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <Search className="size-5 text-primary" /> Encontre empreendedores
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Pesquise por nome, área de atuação, profissão, cidade ou estado para encontrar pessoas
            de diversos segmentos e regiões para trocas e parcerias.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/minha-conta">Completar meu perfil</Link>
        </Button>
      </div>

      <div className="mt-5 space-y-4 rounded-2xl border border-border bg-muted/20 p-4">
        <div>
          <Label htmlFor="member-search">Busca por nome ou palavra-chave</Label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="member-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ex.: Ana Souza, contabilidade, saúde, Curitiba ou SP..."
              className="bg-background pl-9"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="member-area">Área de atuação / segmento</Label>
            <select
              id="member-area"
              value={areaAtuacao}
              onChange={(event) => setAreaAtuacao(event.target.value)}
              className={cn(selectClassName, "mt-1.5")}
            >
              <option value="">Todos os segmentos</option>
              {areaOptions.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="member-profissao">Profissão</Label>
            <Input
              id="member-profissao"
              value={profissao}
              onChange={(event) => setProfissao(event.target.value)}
              placeholder="Ex.: Contadora, Designer..."
              className="mt-1.5 bg-background"
            />
          </div>

          <div>
            <Label htmlFor="member-cidade">Cidade</Label>
            <Input
              id="member-cidade"
              value={cidade}
              onChange={(event) => setCidade(event.target.value)}
              placeholder="Ex.: Recife, Curitiba..."
              className="mt-1.5 bg-background"
            />
          </div>

          <div>
            <Label htmlFor="member-estado">Estado (UF)</Label>
            <select
              id="member-estado"
              value={estado}
              onChange={(event) => setEstado(event.target.value)}
              className={cn(selectClassName, "mt-1.5")}
            >
              <option value="">Todos os estados</option>
              {BRAZIL_UFS.map((uf) => (
                <option key={uf.code} value={uf.code}>
                  {uf.code} — {uf.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span aria-live="polite">
            <strong className="font-semibold text-foreground">{filtered.length}</strong>{" "}
            {filtered.length === 1 ? "empreendedor encontrado" : "empreendedores encontrados"}
            {" · "}
            <strong className="font-semibold text-foreground">{stats.segments}</strong>{" "}
            {stats.segments === 1 ? "segmento" : "segmentos"}
            {" · "}
            <strong className="font-semibold text-foreground">{stats.estados}</strong>{" "}
            {stats.estados === 1 ? "estado/região" : "estados/regiões"}
          </span>
          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <FilterX className="size-4" /> Limpar filtros
            </Button>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-60 w-full rounded-2xl" />
          ))
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center sm:col-span-2 lg:col-span-3">
            <Users className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-semibold">
              {members.length === 0
                ? "Nenhum membro disponível ainda."
                : "Nenhum empreendedor encontrado com esses filtros."}
            </p>
            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={clearFilters}
              >
                <FilterX className="size-4" /> Limpar filtros
              </Button>
            )}
          </div>
        ) : (
          filtered.map((person) => {
            const name = communityDisplayName(person);
            const job = (person.profissao ?? "").trim();
            const segments = profileSegments(person);
            const visibleSegments = segments.slice(0, 5);
            const extraSegments = segments.length - visibleSegments.length;
            const isMe = Boolean(currentUserId) && person.id === currentUserId;

            return (
              <article
                key={person.id}
                className="flex flex-col rounded-2xl border border-border bg-background p-4 shadow-sm transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="size-12 border border-border">
                    {person.avatar_url ? <AvatarImage src={person.avatar_url} alt={name} /> : null}
                    <AvatarFallback>{initials(person.nome)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex flex-wrap items-center gap-2 text-sm font-bold">
                      <span className="truncate">{name}</span>
                      {isMe && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Você
                        </span>
                      )}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                      <MapPin className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">{profileLocation(person)}</span>
                    </p>
                  </div>
                </div>

                <p className="mt-3 flex items-center gap-1.5 text-xs">
                  <Briefcase className="size-3.5 shrink-0 text-primary" />
                  <span className={cn(job ? "font-medium" : "text-muted-foreground")}>
                    {job || "Profissão não informada"}
                  </span>
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {visibleSegments.length === 0 ? (
                    <span className="text-xs text-muted-foreground">Segmento não informado</span>
                  ) : (
                    visibleSegments.map((segment) => {
                      const active =
                        areaAtuacao !== "" &&
                        normalizeSearchText(areaAtuacao) === normalizeSearchText(segment);
                      return (
                        <button
                          key={segment}
                          type="button"
                          onClick={() => setAreaAtuacao(active ? "" : segment)}
                          title={`Filtrar pelo segmento ${segment}`}
                          className={cn(
                            "rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/70",
                          )}
                        >
                          {segment}
                        </button>
                      );
                    })
                  )}
                  {extraSegments > 0 && (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      +{extraSegments}
                    </span>
                  )}
                </div>

                <div className="mt-auto pt-4">
                  {isMe ? (
                    <Button asChild variant="outline" size="sm" className="w-full">
                      <Link to="/minha-conta">Editar meus dados</Link>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={() => onStartConversation(person)}
                    >
                      <MessageCircle className="size-4" /> Conversar
                    </Button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
