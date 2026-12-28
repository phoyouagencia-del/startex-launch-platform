import { supabase } from "@/integrations/supabase/client";

type DbRow = Record<string, unknown>;

type DbResponse<T> = {
  data: T | null;
  error: { message: string; code?: string } | null;
};

type QueryBuilder = PromiseLike<DbResponse<DbRow[]>> & {
  eq(column: string, value: unknown): QueryBuilder;
  in(column: string, values: unknown[]): QueryBuilder;
  order(column: string, options: { ascending: boolean }): QueryBuilder;
};

type CommunityDb = {
  from(table: string): {
    select(columns?: string): QueryBuilder;
    insert(row: DbRow): PromiseLike<DbResponse<DbRow[]>>;
    update(row: DbRow): QueryBuilder;
    delete(): QueryBuilder;
  };
  rpc(name: string, args: DbRow): PromiseLike<DbResponse<unknown>>;
};

const db = supabase as unknown as CommunityDb;

export type CommunityProfile = {
  id: string;
  nome: string;
  avatar_url: string | null;
  cidade: string;
  estado: string;
  profissao?: string;
  area_atuacao?: string;
};

export type CommunityThread = {
  id: string;
  title: string;
  description: string;
  is_private: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type CommunityMessage = {
  id: string;
  thread_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  mentioned_user_ids: string[];
  created_at: string;
};

export type CommunityLike = {
  message_id: string;
  user_id: string;
};

export type CommunityMessageView = CommunityMessage & {
  author: CommunityProfile | null;
  likes: CommunityLike[];
  likeCount: number;
  likedByMe: boolean;
  mentionedProfiles: CommunityProfile[];
  replies: CommunityMessageView[];
};

export type CommunityThreadView = CommunityThread & {
  otherProfile: CommunityProfile | null;
};

export type CommunityThreadsResult = {
  profiles: CommunityProfile[];
  threads: CommunityThread[];
  general: CommunityThread[];
  privateThreads: CommunityThreadView[];
};

export const communityThreadsKey = ["community", "threads"] as const;

export function communityMessagesKey(threadId: string | null) {
  return ["community", "messages", threadId ?? "none"] as const;
}

export function communityDisplayName(profile: CommunityProfile | null | undefined): string {
  return profile?.nome?.trim() || "Membro 4MEI";
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "4M";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

export const BRAZIL_UFS = [
  { code: "AC", name: "Acre" },
  { code: "AL", name: "Alagoas" },
  { code: "AP", name: "Amapá" },
  { code: "AM", name: "Amazonas" },
  { code: "BA", name: "Bahia" },
  { code: "CE", name: "Ceará" },
  { code: "DF", name: "Distrito Federal" },
  { code: "ES", name: "Espírito Santo" },
  { code: "GO", name: "Goiás" },
  { code: "MA", name: "Maranhão" },
  { code: "MT", name: "Mato Grosso" },
  { code: "MS", name: "Mato Grosso do Sul" },
  { code: "MG", name: "Minas Gerais" },
  { code: "PA", name: "Pará" },
  { code: "PB", name: "Paraíba" },
  { code: "PR", name: "Paraná" },
  { code: "PE", name: "Pernambuco" },
  { code: "PI", name: "Piauí" },
  { code: "RJ", name: "Rio de Janeiro" },
  { code: "RN", name: "Rio Grande do Norte" },
  { code: "RS", name: "Rio Grande do Sul" },
  { code: "RO", name: "Rondônia" },
  { code: "RR", name: "Roraima" },
  { code: "SC", name: "Santa Catarina" },
  { code: "SP", name: "São Paulo" },
  { code: "SE", name: "Sergipe" },
  { code: "TO", name: "Tocantins" },
] as const;

const UF_CODES = new Set<string>(BRAZIL_UFS.map((uf) => uf.code));
const UF_NAME_TO_CODE = new Map<string, string>(
  BRAZIL_UFS.map((uf) => [
    uf.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
    uf.code,
  ]),
);
const UF_CODE_TO_NAME = new Map<string, string>(BRAZIL_UFS.map((uf) => [uf.code, uf.name]));

export function normalizeSearchText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function normalizeEstadoUf(value: string | null | undefined): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  const upper = raw.toUpperCase();
  if (UF_CODES.has(upper)) return upper;
  return UF_NAME_TO_CODE.get(normalizeSearchText(raw)) ?? upper;
}

export function profileLocation(profile: CommunityProfile | null | undefined): string {
  if (!profile) return "Localização não informada";
  const cidade = profile.cidade.trim();
  const estado = normalizeEstadoUf(profile.estado);
  if (cidade && estado) return `${cidade} — ${estado}`;
  if (cidade) return cidade;
  if (estado) return estado;
  return "Localização não informada";
}

export function profileSegments(
  profile: Pick<CommunityProfile, "area_atuacao"> | null | undefined,
): string[] {
  const raw = profile?.area_atuacao ?? "";
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;/|\n]+/)) {
    const segment = part.trim();
    const key = normalizeSearchText(segment);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(segment);
  }
  return result;
}

export type CommunityMemberFilters = {
  query?: string;
  areaAtuacao?: string;
  profissao?: string;
  cidade?: string;
  estado?: string;
};

function searchTokens(value: string | undefined): string[] {
  return normalizeSearchText(value).split(/\s+/).filter(Boolean);
}

function memberSearchHaystack(profile: CommunityProfile): string {
  const uf = normalizeEstadoUf(profile.estado);
  return normalizeSearchText(
    [
      profile.nome,
      profile.profissao ?? "",
      profile.area_atuacao ?? "",
      profile.cidade,
      profile.estado,
      uf,
      UF_CODE_TO_NAME.get(uf) ?? "",
    ].join(" "),
  );
}

export function memberMatchesSearch(profile: CommunityProfile, query: string): boolean {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return true;
  const haystack = memberSearchHaystack(profile);
  return tokens.every((token) => haystack.includes(token));
}

export function filterCommunityMembers(
  members: readonly CommunityProfile[],
  filters: CommunityMemberFilters,
): CommunityProfile[] {
  const query = normalizeSearchText(filters.query);
  const area = normalizeSearchText(filters.areaAtuacao);
  const profissaoTokens = searchTokens(filters.profissao);
  const cidadeTokens = searchTokens(filters.cidade);
  const estadoUf = normalizeEstadoUf(filters.estado);

  return members.filter((member) => {
    if (query) {
      const haystack = memberSearchHaystack(member);
      const terms = query.split(/\s+/).filter(Boolean);
      if (!terms.every((term) => haystack.includes(term))) return false;
    }
    if (area) {
      const segments = profileSegments(member);
      const segmentMatch = segments.some((seg) => normalizeSearchText(seg) === area);
      const rawMatch = normalizeSearchText(member.area_atuacao).includes(area);
      if (!segmentMatch && !rawMatch) return false;
    }
    if (profissaoTokens.length > 0) {
      const profissao = normalizeSearchText(member.profissao);
      if (!profissaoTokens.every((token) => profissao.includes(token))) return false;
    }
    if (cidadeTokens.length > 0) {
      const cidade = normalizeSearchText(member.cidade);
      if (!cidadeTokens.every((token) => cidade.includes(token))) return false;
    }
    if (estadoUf && normalizeEstadoUf(member.estado) !== estadoUf) return false;
    return true;
  });
}

export function communityFilterOptions(members: readonly CommunityProfile[]): {
  areas: string[];
  estados: string[];
} {
  const areasByKey = new Map<string, string>();
  const estados = new Set<string>();
  for (const member of members) {
    for (const segment of profileSegments(member)) {
      const key = normalizeSearchText(segment);
      if (!areasByKey.has(key)) areasByKey.set(key, segment);
    }
    const uf = normalizeEstadoUf(member.estado);
    if (uf) estados.add(uf);
  }
  const areas = Array.from(areasByKey.values()).sort((a, b) =>
    a.localeCompare(b, "pt-BR", { sensitivity: "base" }),
  );
  return { areas, estados: Array.from(estados).sort() };
}

const PROFILE_COLUMNS = "id, nome, avatar_url, cidade, estado";
const PROFILE_DIRECTORY_COLUMNS = `${PROFILE_COLUMNS}, profissao, area_atuacao`;

export function isMissingCommunityColumnError(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code === "PGRST204") return true;
  const message = error.message ?? "";
  const namesColumn = message.includes("profissao") || message.includes("area_atuacao");
  return (
    namesColumn &&
    (message.includes("column") ||
      message.includes("schema cache") ||
      message.includes("does not exist"))
  );
}

async function runProfileSelect(
  run: (columns: string) => PromiseLike<DbResponse<DbRow[]>>,
): Promise<DbRow[]> {
  const full = await run(PROFILE_DIRECTORY_COLUMNS);
  const res =
    full.error && isMissingCommunityColumnError(full.error) ? await run(PROFILE_COLUMNS) : full;
  if (res.error) throw res.error;
  return res.data ?? [];
}

function toProfile(row: DbRow): CommunityProfile {
  const avatar = row["avatar_url"] ? String(row["avatar_url"]).trim() : "";
  return {
    id: String(row["id"]),
    nome: String(row["nome"] ?? "").trim() || "Membro 4MEI",
    avatar_url: avatar || null,
    cidade: String(row["cidade"] ?? "").trim(),
    estado: normalizeEstadoUf(String(row["estado"] ?? "")),
    profissao: String(row["profissao"] ?? "").trim(),
    area_atuacao: String(row["area_atuacao"] ?? "").trim(),
  };
}

function toMessage(row: DbRow): CommunityMessage {
  return {
    id: String(row["id"]),
    thread_id: String(row["thread_id"]),
    user_id: String(row["user_id"]),
    parent_id: row["parent_id"] ? String(row["parent_id"]) : null,
    content: String(row["content"] ?? ""),
    mentioned_user_ids: Array.isArray(row["mentioned_user_ids"])
      ? row["mentioned_user_ids"].map((id: unknown) => String(id))
      : [],
    created_at: String(row["created_at"]),
  };
}

function toThread(row: DbRow): CommunityThread {
  return {
    id: String(row["id"]),
    title: String(row["title"] ?? ""),
    description: String(row["description"] ?? ""),
    is_private: Boolean(row["is_private"]),
    created_by: row["created_by"] ? String(row["created_by"]) : null,
    created_at: String(row["created_at"]),
    updated_at: String(row["updated_at"] ?? row["created_at"]),
  };
}

export function buildCommunityMessages(
  messages: CommunityMessage[],
  likes: CommunityLike[],
  profiles: CommunityProfile[],
  currentUserId: string,
): CommunityMessageView[] {
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const likesByMessage = new Map<string, CommunityLike[]>();
  for (const like of likes) {
    const list = likesByMessage.get(like.message_id) ?? [];
    list.push(like);
    likesByMessage.set(like.message_id, list);
  }

  const views = new Map<string, CommunityMessageView>();
  for (const message of messages) {
    const messageLikes = likesByMessage.get(message.id) ?? [];
    const mentionedProfiles = message.mentioned_user_ids
      .map((id) => profilesById.get(id))
      .filter((profile): profile is CommunityProfile => Boolean(profile));
    views.set(message.id, {
      ...message,
      author: profilesById.get(message.user_id) ?? null,
      likes: messageLikes,
      likeCount: messageLikes.length,
      likedByMe: messageLikes.some((like) => like.user_id === currentUserId),
      mentionedProfiles,
      replies: [],
    });
  }

  const roots: CommunityMessageView[] = [];
  for (const view of views.values()) {
    if (view.parent_id) {
      const parent = views.get(view.parent_id);
      if (parent) parent.replies.push(view);
      else roots.push(view);
    } else {
      roots.push(view);
    }
  }

  const byCreatedAt = (a: CommunityMessageView, b: CommunityMessageView) =>
    a.created_at.localeCompare(b.created_at);

  roots.sort(byCreatedAt);
  for (const root of roots) root.replies.sort(byCreatedAt);
  return roots;
}

async function fetchProfiles(): Promise<CommunityProfile[]> {
  const rows = await runProfileSelect((columns) =>
    db.from("community_profiles").select(columns).order("nome", { ascending: true }),
  );
  return rows.map(toProfile);
}

export async function fetchCommunityThreads(
  currentUserId: string,
): Promise<CommunityThreadsResult> {
  const [profiles, threadsRes, membersRes] = await Promise.all([
    fetchProfiles(),
    db
      .from("community_threads")
      .select("id, title, description, is_private, created_by, created_at, updated_at")
      .order("created_at", { ascending: true }),
    db.from("community_thread_members").select("thread_id, user_id"),
  ]);

  if (threadsRes.error) throw threadsRes.error;
  if (membersRes.error) throw membersRes.error;

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const threads: CommunityThread[] = (threadsRes.data ?? []).map(toThread);

  const membersByThread = new Map<string, string[]>();
  for (const row of membersRes.data ?? []) {
    const threadId = String(row["thread_id"]);
    const userId = String(row["user_id"]);
    const list = membersByThread.get(threadId) ?? [];
    if (!list.includes(userId)) list.push(userId);
    membersByThread.set(threadId, list);
  }

  const general = threads.filter((thread) => !thread.is_private);
  const privateThreads: CommunityThreadView[] = threads
    .filter((thread) => thread.is_private)
    .map((thread) => {
      const memberIds = membersByThread.get(thread.id) ?? [];
      if (!memberIds.includes(currentUserId)) return null;
      const otherId = memberIds.find((id) => id !== currentUserId) ?? null;
      return {
        ...thread,
        otherProfile: otherId ? (profilesById.get(otherId) ?? null) : null,
      };
    })
    .filter((thread): thread is CommunityThreadView => thread !== null)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  return { profiles, threads, general, privateThreads };
}

export async function fetchCommunityMessages(
  threadId: string,
  currentUserId: string,
): Promise<CommunityMessageView[]> {
  const messagesRes = await db
    .from("community_messages")
    .select("id, thread_id, user_id, parent_id, content, mentioned_user_ids, created_at")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true });

  if (messagesRes.error) throw messagesRes.error;

  const messages: CommunityMessage[] = (messagesRes.data ?? []).map(toMessage);
  if (messages.length === 0) return [];

  const messageIds = messages.map((message) => message.id);
  const profileIds = Array.from(
    new Set([
      ...messages.map((message) => message.user_id),
      ...messages.flatMap((message) => message.mentioned_user_ids),
    ]),
  );

  const [likesRes, profileRows] = await Promise.all([
    db.from("community_message_likes").select("message_id, user_id").in("message_id", messageIds),
    runProfileSelect((columns) =>
      db.from("community_profiles").select(columns).in("id", profileIds),
    ),
  ]);

  if (likesRes.error) throw likesRes.error;

  const likes: CommunityLike[] = (likesRes.data ?? []).map((row: DbRow) => ({
    message_id: String(row["message_id"]),
    user_id: String(row["user_id"]),
  }));
  const profiles: CommunityProfile[] = profileRows.map(toProfile);

  return buildCommunityMessages(messages, likes, profiles, currentUserId);
}

export async function insertCommunityMessage(input: {
  threadId: string;
  userId: string;
  content: string;
  parentId: string | null;
  mentionedUserIds: string[];
}): Promise<void> {
  const { error } = await db.from("community_messages").insert({
    thread_id: input.threadId,
    user_id: input.userId,
    parent_id: input.parentId,
    content: input.content,
    mentioned_user_ids: input.mentionedUserIds,
  });
  if (error) throw error;
}

export async function setCommunityLike(
  messageId: string,
  userId: string,
  liked: boolean,
): Promise<void> {
  const { error } = liked
    ? await db
        .from("community_message_likes")
        .delete()
        .eq("message_id", messageId)
        .eq("user_id", userId)
    : await db.from("community_message_likes").insert({ message_id: messageId, user_id: userId });
  if (error) throw error;
}

export function canDeleteCommunityMessage(
  message: Pick<CommunityMessage, "user_id">,
  currentUserId: string,
): boolean {
  return Boolean(currentUserId) && message.user_id === currentUserId;
}

export async function deleteCommunityMessage(messageId: string, userId: string): Promise<void> {
  if (!userId) throw new Error("Você só pode excluir seus próprios comentários.");
  const { error } = await db
    .from("community_messages")
    .delete()
    .eq("id", messageId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function updateOwnCommunityProfile(input: {
  userId: string;
  nome: string;
  telefone: string;
  cidade: string;
  estado: string;
  profissao: string;
  areaAtuacao: string;
}): Promise<{ message: string; code?: string } | null> {
  const { error } = await db
    .from("profiles")
    .update({
      nome: input.nome,
      telefone: input.telefone,
      cidade: input.cidade,
      estado: input.estado,
      profissao: input.profissao,
      area_atuacao: input.areaAtuacao,
    })
    .eq("id", input.userId);
  return error;
}

export async function createPrivateThread(otherUserId: string): Promise<string> {
  const { data, error } = await db.rpc("get_or_create_private_thread", {
    _other_user: otherUserId,
  });
  if (error) throw error;
  if (!data) throw new Error("Não foi possível iniciar a conversa.");
  return String(data);
}
