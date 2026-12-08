import type { BoardPayload } from "@/store/board-store";
import type { Board, Card, Label, List } from "@/types/trello";
import { supabase } from "./supabase";

const ACTIVE_KEY = "openkanban:activeBoardId";

let lastLocalSaveAt: string | null = null;
export function getLastLocalSaveAt() {
  return lastLocalSaveAt;
}

function client() {
  if (!supabase) throw new Error("Supabase não configurado.");
  return supabase;
}

function now() {
  return new Date().toISOString();
}

function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function currentUserId(): Promise<string> {
  const { data, error } = await client().auth.getSession();
  if (error || !data.session?.user) throw new Error("Faça login para usar o modo nuvem.");
  return data.session.user.id;
}

export function setActiveBoard(boardId: string | null) {
  if (boardId) localStorage.setItem(ACTIVE_KEY, boardId);
  else localStorage.removeItem(ACTIVE_KEY);
}

export function getActiveBoard(): string | null {
  return localStorage.getItem(ACTIVE_KEY);
}

const DEFAULT_LABELS: Array<{ name: string; color: Label["color"] }> = [
  { name: "Prioridade", color: "green" },
  { name: "Em progresso", color: "yellow" },
  { name: "Atenção", color: "orange" },
  { name: "Bloqueado", color: "red" },
  { name: "Ideia", color: "purple" },
  { name: "Info", color: "blue" },
];

function makeLabels(boardId: string): Label[] {
  return DEFAULT_LABELS.map((l, i) => ({
    id: `${boardId}-label-${i + 1}`,
    idBoard: boardId,
    name: l.name,
    color: l.color,
  }));
}

function makeLists(boardId: string, names: string[]): List[] {
  return names.map((name, i) => ({
    id: `${boardId}-list-${i + 1}`,
    name,
    closed: false,
    idBoard: boardId,
    pos: (i + 1) * 16384,
    subscribed: false,
  }));
}

function makeBoard(id: string, name: string, desc: string, background: string): Board {
  return {
    id,
    name,
    desc,
    closed: false,
    shortLink: id.slice(-6),
    shortUrl: "",
    prefs: { permissionLevel: "private", background, backgroundImage: null },
    members: [],
    labels: makeLabels(id),
    automations: [],
    automationLogs: [],
    dateLastActivity: now(),
    dateLastView: now(),
    schemaVersion: 2,
    createdAt: now(),
    updatedAt: now(),
  };
}

async function buildTemplate(name: string, template = "blank"): Promise<BoardPayload> {
  const id = `board-${uid()}`;

  if (template === "personal" || template === "seed") {
    const [boardSeed, listsSeed, cardsSeed] = await Promise.all([
      import("../../shared/board-seed.json"),
      import("../../shared/lists-seed.json"),
      import("../../shared/cards-seed.json"),
    ]);
    const board = { ...(boardSeed.default as unknown as Board), id, name: name.trim() || "Meu quadro", createdAt: now(), updatedAt: now() };
    board.labels = (board.labels ?? []).map((l) => ({ ...l, idBoard: id }));
    board.members = board.members ?? [];
    board.automations = board.automations ?? [];
    board.automationLogs = board.automationLogs ?? [];
    const lists = (listsSeed.default as unknown as List[]).map((l) => ({ ...l, idBoard: id }));
    const cards = (cardsSeed.default as unknown as Card[]).map((c) => ({ ...c, idBoard: id }));
    return { schemaVersion: 2, board, lists, cards };
  }

  if (template === "study") {
    return {
      schemaVersion: 2,
      board: makeBoard(id, name.trim() || "Estudos", "Quadro de estudos", "linear-gradient(135deg, #0079BF 0%, #00AECC 100%)"),
      lists: makeLists(id, ["A estudar", "Estudando", "Revisar", "Concluído"]),
      cards: [],
    };
  }

  if (template === "freelance") {
    return {
      schemaVersion: 2,
      board: makeBoard(id, name.trim() || "Freelance", "Quadro freelance", "linear-gradient(135deg, #1D2125 0%, #344563 100%)"),
      lists: makeLists(id, ["Backlog", "Proposta", "Em execução", "Revisão", "Entregue"]),
      cards: [],
    };
  }

  return {
    schemaVersion: 2,
    board: makeBoard(id, name.trim() || "Novo quadro", "", "#0079BF"),
    lists: makeLists(id, ["A fazer", "Em andamento", "Concluído"]),
    cards: [],
  };
}

function normalize(payload: BoardPayload): BoardPayload {
  const board = payload.board ?? ({} as Board);
  const lists = payload.lists ?? [];
  const cards = (payload.cards ?? []).map((c) => ({
    ...c,
    links: c.links ?? [],
    critical: c.critical ?? false,
    listEntries: c.listEntries ?? { [c.idList]: c.dateLastActivity },
  }));
  return { schemaVersion: 2, board, lists, cards };
}

async function upsertBoard(payload: BoardPayload, boardId?: string): Promise<BoardPayload> {
  const sb = client();
  const userId = await currentUserId();
  const id = boardId ?? payload.board.id ?? `board-${uid()}`;
  const data = normalize({ ...payload, board: { ...payload.board, id } });
  const updatedAt = now();
  const row = {
    name: data.board.name?.trim() || "Sem nome",
    desc: data.board.desc ?? "",
    data,
    updated_at: updatedAt,
  };

  const existing = await sb.from("boards").select("user_id").eq("id", id).maybeSingle();
  if (existing.error) throw existing.error;

  if (existing.data) {
    // Editor pode atualizar o conteúdo, mas não o dono/share (protegido por trigger).
    const { error } = await sb.from("boards").update(row).eq("id", id);
    if (error) throw error;
  } else {
    const { error } = await sb.from("boards").insert({ id, user_id: userId, ...row });
    if (error) throw error;
    data.board.ownerId = userId;
    data.board.role = "owner";
  }

  lastLocalSaveAt = updatedAt;
  setActiveBoard(id);
  return data;
}

export async function fetchBoards(): Promise<{
  activeBoardId: string | null;
  boards: Array<{ id: string; name: string; desc?: string; updatedAt?: string | null; createdAt?: string | null; ownerId?: string; role?: "owner" | "editor" | "viewer" }>;
}> {
  const sb = client();
  const userId = await currentUserId();
  const { data, error } = await sb
    .from("boards")
    .select("id,name,desc,updated_at,created_at,user_id")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const { data: memberships, error: mErr } = await sb
    .from("board_members")
    .select("board_id,role")
    .eq("user_id", userId);
  if (mErr) throw mErr;
  const roleByBoard = new Map((memberships ?? []).map((m: any) => [String(m.board_id), m.role]));
  const boards = (data ?? []).map((b: any) => ({
    id: String(b.id),
    name: String(b.name ?? "Sem nome"),
    desc: String(b.desc ?? ""),
    updatedAt: b.updated_at ?? null,
    createdAt: b.created_at ?? null,
    ownerId: String(b.user_id),
    role: String(b.user_id) === userId ? ("owner" as const) : ((roleByBoard.get(String(b.id)) ?? "viewer") as "editor" | "viewer"),
  }));
  const stored = getActiveBoard();
  const activeBoardId = boards.some((b) => b.id === stored) ? stored : (boards[0]?.id ?? null);
  if (activeBoardId) setActiveBoard(activeBoardId);
  return { activeBoardId, boards };
}

export async function fetchBoard(boardId?: string): Promise<BoardPayload> {
  const sb = client();
  const userId = await currentUserId();
  const id = boardId ?? getActiveBoard() ?? undefined;

  let row: { id: string; user_id: string; data: BoardPayload } | null = null;

  if (id) {
    const { data, error } = await sb.from("boards").select("id,user_id,data").eq("id", id).maybeSingle();
    if (error) throw error;
    row = data as { id: string; user_id: string; data: BoardPayload } | null;
  }

  if (!row) {
    const { data, error } = await sb
      .from("boards")
      .select("id,user_id,data")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    row = data as { id: string; user_id: string; data: BoardPayload } | null;
  }

  if (!row) {
    const payload = await buildTemplate("Meu quadro", "blank");
    return upsertBoard(payload);
  }

  setActiveBoard(row.id);
  const payload = normalize(row.data);
  payload.board.ownerId = row.user_id;
  payload.board.role = row.user_id === userId ? "owner" : ((await getMemberRole(row.id, userId)) ?? "viewer");
  return payload;
}

export async function saveBoard(payload: BoardPayload, boardId?: string): Promise<{ ok: boolean }> {
  await upsertBoard(payload, boardId);
  return { ok: true };
}

export async function createBoard(input: { name: string; template?: string }): Promise<{ ok: boolean; board: { id: string; name: string } }> {
  const payload = await buildTemplate(input.name, input.template);
  const saved = await upsertBoard(payload);
  return { ok: true, board: { id: saved.board.id, name: saved.board.name } };
}

export async function activateBoard(boardId: string): Promise<void> {
  setActiveBoard(boardId);
}

export async function deleteBoard(boardId: string): Promise<void> {
  const { error } = await client().from("boards").delete().eq("id", boardId);
  if (error) throw error;
  if (getActiveBoard() === boardId) setActiveBoard(null);
}

export async function importBoard(payload: BoardPayload): Promise<{ ok: boolean; board: { id: string; name: string } }> {
  const clone = JSON.parse(JSON.stringify(payload)) as BoardPayload;
  const newId = `board-${uid()}`;
  clone.board = { ...clone.board, id: newId, createdAt: now(), updatedAt: now() };
  clone.board.labels = (clone.board.labels ?? []).map((l) => ({ ...l, idBoard: newId }));
  clone.lists = (clone.lists ?? []).map((l) => ({ ...l, idBoard: newId }));
  clone.cards = (clone.cards ?? []).map((c) => ({ ...c, idBoard: newId }));
  const saved = await upsertBoard(clone, newId);
  return { ok: true, board: { id: saved.board.id, name: saved.board.name } };
}

export async function createBackup(): Promise<{ ok: boolean; createdAt: string; dir: string }> {
  const payload = await fetchBoard();
  const userId = await currentUserId();
  const { error } = await client().from("board_backups").insert({
    board_id: payload.board.id,
    user_id: userId,
    data: payload,
  });
  if (error) throw error;
  return { ok: true, createdAt: now(), dir: "supabase" };
}

export async function listBackups(): Promise<{ backups: Array<{ name: string; createdAt?: string; reason?: string }> }> {
  const { data, error } = await client()
    .from("board_backups")
    .select("id,created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return {
    backups: (data ?? []).map((b: any) => ({ name: String(b.id), createdAt: b.created_at, reason: "manual" })),
  };
}

// ---------------------------------------------------------------------------
// Compartilhamento público (somente leitura)
// ---------------------------------------------------------------------------

export interface ShareInfo {
  enabled: boolean;
  token: string | null;
}

function makeShareToken() {
  return uid().replace(/-/g, "");
}

export async function getShareInfo(boardId: string): Promise<ShareInfo> {
  const { data, error } = await client()
    .from("boards")
    .select("share_token,is_public")
    .eq("id", boardId)
    .maybeSingle();
  if (error) throw error;
  const row = data as { share_token: string | null; is_public: boolean } | null;
  return { enabled: Boolean(row?.is_public && row.share_token), token: row?.share_token ?? null };
}

export async function enableShare(boardId: string): Promise<ShareInfo> {
  const token = makeShareToken();
  const { error } = await client()
    .from("boards")
    .update({ share_token: token, is_public: true })
    .eq("id", boardId);
  if (error) throw error;
  return { enabled: true, token };
}

export async function disableShare(boardId: string): Promise<void> {
  const { error } = await client().from("boards").update({ is_public: false }).eq("id", boardId);
  if (error) throw error;
}

export async function fetchSharedBoard(token: string): Promise<BoardPayload | null> {
  const { data, error } = await client()
    .from("boards")
    .select("data")
    .eq("share_token", token)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw error;
  const row = data as { data: BoardPayload } | null;
  return row?.data ? normalize(row.data) : null;
}

// ---------------------------------------------------------------------------
// Colaboração
// ---------------------------------------------------------------------------

export type BoardRole = "editor" | "viewer";

export interface BoardMemberRow {
  boardId: string;
  userId: string;
  role: BoardRole;
  email: string | null;
  displayName: string | null;
}

export async function getMemberRole(boardId: string, userId: string): Promise<BoardRole | null> {
  const { data, error } = await client()
    .from("board_members")
    .select("role")
    .eq("board_id", boardId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data as { role: BoardRole } | null)?.role ?? null;
}

export async function getBoardMembers(boardId: string): Promise<BoardMemberRow[]> {
  const { data, error } = await client()
    .from("board_members")
    .select("board_id,user_id,role,email,display_name")
    .eq("board_id", boardId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((m: any) => ({
    boardId: String(m.board_id),
    userId: String(m.user_id),
    role: m.role as BoardRole,
    email: m.email ?? null,
    displayName: m.display_name ?? null,
  }));
}

export async function createInvite(boardId: string, role: BoardRole): Promise<string> {
  const userId = await currentUserId();
  const token = uid().replace(/-/g, "");
  const { error } = await client().from("board_invites").insert({
    token,
    board_id: boardId,
    role,
    created_by: userId,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) throw error;
  return token;
}

export async function acceptBoardInvite(token: string): Promise<string> {
  const { data, error } = await client().rpc("accept_board_invite", { invite_token: token });
  if (error) throw error;
  const boardId = String(data);
  setActiveBoard(boardId);
  return boardId;
}

export async function removeBoardMember(boardId: string, userId: string): Promise<void> {
  const { error } = await client()
    .from("board_members")
    .delete()
    .eq("board_id", boardId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function updateBoardMemberRole(boardId: string, userId: string, role: BoardRole): Promise<void> {
  const { error } = await client()
    .from("board_members")
    .update({ role })
    .eq("board_id", boardId)
    .eq("user_id", userId);
  if (error) throw error;
}
