import type { Board } from "@/types/trello";
import type { BoardPayload } from "@/store/board-store";
import { isCloudEnabled } from "./supabase";
import * as cloud from "./cloud-api";

const BASE = "/api";

export interface BoardSummary {
  id: string;
  name: string;
  desc?: string;
  updatedAt?: string | null;
  createdAt?: string | null;
  ownerId?: string;
  role?: "owner" | "editor" | "viewer";
  prefs?: unknown;
}

export async function fetchBoards(): Promise<{ activeBoardId: string | null; boards: BoardSummary[] }> {
  if (isCloudEnabled) return cloud.fetchBoards();
  const res = await fetch(`${BASE}/boards`);
  if (!res.ok) throw new Error(`GET /api/boards → ${res.status}`);
  return (await res.json()) as { activeBoardId: string | null; boards: BoardSummary[] };
}

export async function fetchBoard(boardId?: string): Promise<BoardPayload> {
  if (isCloudEnabled) return cloud.fetchBoard(boardId);
  const q = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
  const res = await fetch(`${BASE}/board${q}`);
  if (!res.ok) throw new Error(`GET /api/board → ${res.status}`);
  return (await res.json()) as BoardPayload;
}

export async function saveBoard(payload: BoardPayload, boardId?: string): Promise<{ ok: boolean }> {
  if (isCloudEnabled) return cloud.saveBoard(payload, boardId);
  const id = boardId ?? (payload.board as Board | null)?.id;
  const q = id ? `?boardId=${encodeURIComponent(id)}` : "";
  const res = await fetch(`${BASE}/board${q}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`PUT /api/board → ${res.status}`);
  return (await res.json()) as { ok: boolean };
}

export async function createBoard(input: { name: string; template?: string }): Promise<{ ok: boolean; board: BoardSummary }> {
  if (isCloudEnabled) return cloud.createBoard(input);
  const res = await fetch(`${BASE}/boards`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`POST /api/boards → ${res.status}`);
  return (await res.json()) as { ok: boolean; board: BoardSummary };
}

export async function activateBoard(boardId: string): Promise<void> {
  if (isCloudEnabled) return cloud.activateBoard(boardId);
  const res = await fetch(`${BASE}/boards/${encodeURIComponent(boardId)}/activate`, { method: "POST" });
  if (!res.ok) throw new Error(`POST activate → ${res.status}`);
}

export async function deleteBoard(boardId: string): Promise<void> {
  if (isCloudEnabled) return cloud.deleteBoard(boardId);
  const res = await fetch(`${BASE}/boards/${encodeURIComponent(boardId)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`DELETE board → ${res.status}`);
}

/** Baixa o quadro como JSON (funciona local e na nuvem). */
export async function downloadBoard(payload: BoardPayload): Promise<void> {
  let blob: Blob;
  let filename = `${payload.board.name?.replace(/[^\w.-]+/g, "-") || "openkanban"}.json`;

  if (isCloudEnabled) {
    blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  } else {
    const id = payload.board.id;
    const res = await fetch(`${BASE}/board/export?boardId=${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`GET export → ${res.status}`);
    blob = await res.blob();
    filename = `${id}-export.json`;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importBoard(payload: BoardPayload): Promise<{ ok: boolean; board: BoardSummary }> {
  if (isCloudEnabled) return cloud.importBoard(payload);
  const res = await fetch(`${BASE}/board/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`POST /api/board/import → ${res.status}`);
  return (await res.json()) as { ok: boolean; board: BoardSummary };
}

export async function createBackup(): Promise<{ ok: boolean; createdAt: string; dir: string }> {
  if (isCloudEnabled) return cloud.createBackup();
  const res = await fetch(`${BASE}/backups`, { method: "POST" });
  if (!res.ok) throw new Error(`POST /api/backups → ${res.status}`);
  return (await res.json()) as { ok: boolean; createdAt: string; dir: string };
}

export async function listBackups(): Promise<{ backups: Array<{ name: string; createdAt?: string; reason?: string }> }> {
  if (isCloudEnabled) return cloud.listBackups();
  const res = await fetch(`${BASE}/backups`);
  if (!res.ok) throw new Error(`GET /api/backups → ${res.status}`);
  return (await res.json()) as { backups: Array<{ name: string; createdAt?: string; reason?: string }> };
}

/** Evento de agenda externa (iCal/Google Agenda). */
export interface ExternalCalEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  allDay: boolean;
  recurring: boolean;
}

/**
 * Eventos de agenda externa via proxy do servidor (`GET /api/calendar/ics`).
 * O servidor busca o iCal público, valida (anti-SSRF) e cacheia por 1h.
 */
export async function fetchCalendarEvents(icsUrl: string): Promise<ExternalCalEvent[]> {
  const res = await fetch(`${BASE}/calendar/ics?url=${encodeURIComponent(icsUrl)}`);
  const data = (await res.json().catch(() => null)) as
    | { ok: boolean; events?: ExternalCalEvent[]; error?: string }
    | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `GET /api/calendar/ics → ${res.status}`);
  }
  return data.events ?? [];
}

/** Placeholder para tipagem de Board usada no seed offline. */
export type { Board };

// ---------------------------------------------------------------------------
// Compartilhamento público (somente leitura)
// ---------------------------------------------------------------------------

export interface ShareInfo {
  enabled: boolean;
  token: string | null;
}

export async function getShareInfo(boardId: string): Promise<ShareInfo> {
  if (isCloudEnabled) return cloud.getShareInfo(boardId);
  return { enabled: false, token: null };
}

export async function enableShare(boardId: string): Promise<ShareInfo> {
  if (!isCloudEnabled) throw new Error("Compartilhamento público disponível apenas no modo nuvem.");
  return cloud.enableShare(boardId);
}

export async function disableShare(boardId: string): Promise<void> {
  if (!isCloudEnabled) return;
  return cloud.disableShare(boardId);
}

export async function fetchSharedBoard(token: string): Promise<BoardPayload | null> {
  if (!isCloudEnabled) return null;
  return cloud.fetchSharedBoard(token);
}

// ---------------------------------------------------------------------------
// Colaboração (nuvem)
// ---------------------------------------------------------------------------

export type BoardRole = "editor" | "viewer";

export interface BoardMemberRow {
  boardId: string;
  userId: string;
  role: BoardRole;
  email: string | null;
  displayName: string | null;
}

export async function getBoardMembers(boardId: string): Promise<BoardMemberRow[]> {
  if (!isCloudEnabled) return [];
  return cloud.getBoardMembers(boardId);
}

export async function createInvite(boardId: string, role: BoardRole): Promise<string> {
  if (!isCloudEnabled) throw new Error("Colaboração disponível apenas no modo nuvem.");
  return cloud.createInvite(boardId, role);
}

export async function acceptBoardInvite(token: string): Promise<string> {
  if (!isCloudEnabled) throw new Error("Convite disponível apenas no modo nuvem.");
  return cloud.acceptBoardInvite(token);
}

export async function removeBoardMember(boardId: string, userId: string): Promise<void> {
  if (!isCloudEnabled) return;
  return cloud.removeBoardMember(boardId, userId);
}

export async function updateBoardMemberRole(boardId: string, userId: string, role: BoardRole): Promise<void> {
  if (!isCloudEnabled) return;
  return cloud.updateBoardMemberRole(boardId, userId, role);
}
