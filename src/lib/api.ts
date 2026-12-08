import type { Board } from "@/types/trello";
import type { BoardPayload } from "@/store/board-store";

const BASE = "/api";

export interface BoardSummary {
  id: string;
  name: string;
  desc?: string;
  updatedAt?: string | null;
  createdAt?: string | null;
  prefs?: unknown;
}

export async function fetchBoards(): Promise<{ activeBoardId: string | null; boards: BoardSummary[] }> {
  const res = await fetch(`${BASE}/boards`);
  if (!res.ok) throw new Error(`GET /api/boards → ${res.status}`);
  return (await res.json()) as { activeBoardId: string | null; boards: BoardSummary[] };
}

export async function fetchBoard(boardId?: string): Promise<BoardPayload> {
  const q = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
  const res = await fetch(`${BASE}/board${q}`);
  if (!res.ok) throw new Error(`GET /api/board → ${res.status}`);
  return (await res.json()) as BoardPayload;
}

export async function saveBoard(payload: BoardPayload, boardId?: string): Promise<{ ok: boolean }> {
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
  const res = await fetch(`${BASE}/boards`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`POST /api/boards → ${res.status}`);
  return (await res.json()) as { ok: boolean; board: BoardSummary };
}

export async function activateBoard(boardId: string): Promise<void> {
  const res = await fetch(`${BASE}/boards/${encodeURIComponent(boardId)}/activate`, { method: "POST" });
  if (!res.ok) throw new Error(`POST activate → ${res.status}`);
}

export async function deleteBoard(boardId: string): Promise<void> {
  const res = await fetch(`${BASE}/boards/${encodeURIComponent(boardId)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`DELETE board → ${res.status}`);
}

export async function exportBoardUrl(boardId?: string): Promise<string> {
  const q = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
  return `${BASE}/board/export${q}`;
}

export async function importBoard(payload: BoardPayload): Promise<{ ok: boolean; board: BoardSummary }> {
  const res = await fetch(`${BASE}/board/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`POST /api/board/import → ${res.status}`);
  return (await res.json()) as { ok: boolean; board: BoardSummary };
}

export async function createBackup(): Promise<{ ok: boolean; createdAt: string; dir: string }> {
  const res = await fetch(`${BASE}/backups`, { method: "POST" });
  if (!res.ok) throw new Error(`POST /api/backups → ${res.status}`);
  return (await res.json()) as { ok: boolean; createdAt: string; dir: string };
}

export async function listBackups(): Promise<{ backups: Array<{ name: string; createdAt?: string; reason?: string }> }> {
  const res = await fetch(`${BASE}/backups`);
  if (!res.ok) throw new Error(`GET /api/backups → ${res.status}`);
  return (await res.json()) as { backups: Array<{ name: string; createdAt?: string; reason?: string }> };
}

export type { Board };
