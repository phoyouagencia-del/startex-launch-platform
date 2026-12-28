import { describe, expect, it } from "vitest";
import {
  buildCommunityMessages,
  canDeleteCommunityMessage,
  communityDisplayName,
  communityFilterOptions,
  filterCommunityMembers,
  initials,
  isMissingCommunityColumnError,
  normalizeEstadoUf,
  profileLocation,
  profileSegments,
  type CommunityLike,
  type CommunityMessage,
  type CommunityProfile,
} from "@/lib/community";

const profiles: CommunityProfile[] = [
  { id: "ana", nome: "Ana Souza", avatar_url: null, cidade: "São Paulo", estado: "SP" },
  { id: "maria", nome: "Maria Lima", avatar_url: null, cidade: "", estado: "MG" },
];

function message(overrides: Partial<CommunityMessage>): CommunityMessage {
  return {
    id: "m1",
    thread_id: "thread",
    user_id: "ana",
    parent_id: null,
    content: "Mensagem",
    mentioned_user_ids: [],
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("community", () => {
  it("permite excluir apenas comentários do próprio usuário", () => {
    expect(canDeleteCommunityMessage(message({ user_id: "ana" }), "ana")).toBe(true);
    expect(canDeleteCommunityMessage(message({ user_id: "maria" }), "ana")).toBe(false);
    expect(canDeleteCommunityMessage(message({ user_id: "maria" }), "admin")).toBe(false);
    expect(canDeleteCommunityMessage(message({ user_id: "" }), "")).toBe(false);
  });

  it("mantém visível a resposta de outro autor quando o comentário pai é excluído", () => {
    const views = buildCommunityMessages(
      [message({ id: "reply", user_id: "maria", parent_id: null, content: "Resposta preservada" })],
      [],
      profiles,
      "ana",
    );
    expect(views).toHaveLength(1);
    expect(views[0]?.content).toBe("Resposta preservada");
    expect(views[0]?.author?.nome).toBe("Maria Lima");
  });

  it("formata nome, iniciais e localização dos membros", () => {
    expect(communityDisplayName(profiles[0])).toBe("Ana Souza");
    expect(communityDisplayName(null)).toBe("Membro 4MEI");
    expect(initials("  ana souza ")).toBe("AS");
    expect(initials("")).toBe("4M");
    expect(profileLocation(profiles[0])).toBe("São Paulo — SP");
    expect(profileLocation(profiles[1])).toBe("MG");
    expect(profileLocation(null)).toBe("Localização não informada");
  });

  it("monta respostas, curtidas e menções a partir das mensagens", () => {
    const messages = [
      message({ id: "root", created_at: "2026-01-01T00:00:00Z" }),
      message({
        id: "reply",
        user_id: "maria",
        parent_id: "root",
        content: "Resposta",
        mentioned_user_ids: ["ana"],
        created_at: "2026-01-01T00:01:00Z",
      }),
    ];
    const likes: CommunityLike[] = [
      { message_id: "root", user_id: "maria" },
      { message_id: "root", user_id: "ana" },
    ];

    const [view] = buildCommunityMessages(messages, likes, profiles, "ana");

    expect(view?.id).toBe("root");
    expect(view?.likeCount).toBe(2);
    expect(view?.likedByMe).toBe(true);
    expect(view?.replies).toHaveLength(1);
    expect(view?.replies[0]?.author?.nome).toBe("Maria Lima");
    expect(view?.replies[0]?.mentionedProfiles.map((profile) => profile.id)).toEqual(["ana"]);
  });
});

describe("busca de empreendedores na comunidade", () => {
  const members: CommunityProfile[] = [
    {
      id: "1",
      nome: "José Almeida",
      avatar_url: null,
      cidade: "São Paulo",
      estado: "SP",
      profissao: "Contador",
      area_atuacao: "Finanças, Contabilidade",
    },
    {
      id: "2",
      nome: "Beatriz Nunes",
      avatar_url: null,
      cidade: "Belo Horizonte",
      estado: "MG",
      profissao: "Designer",
      area_atuacao: "Design, Marketing",
    },
    {
      id: "3",
      nome: "Carla Souza",
      avatar_url: null,
      cidade: "Recife",
      estado: "Pernambuco",
      profissao: "Nutricionista",
      area_atuacao: "Saúde",
    },
  ];

  it("quebra áreas de atuação em segmentos individuais sem duplicar", () => {
    expect(
      profileSegments({ area_atuacao: "Finanças, Contabilidade; finanças / Educação" }),
    ).toEqual(["Finanças", "Contabilidade", "Educação"]);
    expect(profileSegments({ area_atuacao: "  " })).toEqual([]);
  });

  it("normaliza UF por sigla ou nome completo", () => {
    expect(normalizeEstadoUf("sp")).toBe("SP");
    expect(normalizeEstadoUf("São Paulo")).toBe("SP");
    expect(normalizeEstadoUf("Pernambuco")).toBe("PE");
  });

  it("pesquisa por nome, área de atuação, profissão, cidade e estado sem diferenciar acento", () => {
    expect(filterCommunityMembers(members, { query: "jose" }).map((m) => m.id)).toEqual(["1"]);
    expect(filterCommunityMembers(members, { areaAtuacao: "Marketing" }).map((m) => m.id)).toEqual([
      "2",
    ]);
    expect(filterCommunityMembers(members, { profissao: "nutri" }).map((m) => m.id)).toEqual(["3"]);
    expect(filterCommunityMembers(members, { cidade: "sao paulo" }).map((m) => m.id)).toEqual([
      "1",
    ]);
    expect(filterCommunityMembers(members, { estado: "PE" }).map((m) => m.id)).toEqual(["3"]);
  });

  it("combina filtros simultaneamente e cobre diversos segmentos e regiões sem filtro", () => {
    expect(filterCommunityMembers(members, {})).toHaveLength(3);
    expect(filterCommunityMembers(members, { areaAtuacao: "Finanças", estado: "MG" })).toHaveLength(
      0,
    );
    expect(
      filterCommunityMembers(members, { areaAtuacao: "Finanças", estado: "São Paulo" }).map(
        (m) => m.id,
      ),
    ).toEqual(["1"]);
    expect(
      filterCommunityMembers(members, { query: "contador sao paulo" }).map((m) => m.id),
    ).toEqual(["1"]);
    expect(filterCommunityMembers(members, { query: "pernambuco" }).map((m) => m.id)).toEqual([
      "3",
    ]);
  });

  it("extrai opções únicas de segmentos e estados para os filtros", () => {
    const options = communityFilterOptions(members);
    expect(options.areas).toEqual(["Contabilidade", "Design", "Finanças", "Marketing", "Saúde"]);
    expect(options.estados).toEqual(["MG", "PE", "SP"]);
  });

  it("detecta colunas ausentes para manter fallback seguro antes de rodar o SQL", () => {
    expect(
      isMissingCommunityColumnError({
        code: "PGRST204",
        message:
          "Could not find the 'profissao' column of 'community_profiles' in the schema cache",
      }),
    ).toBe(true);
    expect(
      isMissingCommunityColumnError({
        message: "column community_profiles.profissao does not exist",
      }),
    ).toBe(true);
    expect(isMissingCommunityColumnError({ message: "permission denied" })).toBe(false);
  });
});
