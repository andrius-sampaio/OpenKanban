import type { Board } from "@/types/trello";
import type { BoardPayload } from "@/store/board-store";

/**
 * Cliente HTTP — espelha o formato de sincronização:
 * GET  /api/board  → quadro completo (equivalente ao `GET /1/board/{id}?cards=visible&lists=open`)
 * PUT  /api/board  → persistência do quadro
 *
 * Evidência (REA/rede): o Trello carrega o quadro inteiro em uma chamada
 * (cards visíveis + listas abertas + checklists sem checkItems) e aplica
 * mutações por entidade de forma otimista (GraphQL `updateCard`, `bulkMoveCards`).
 * Aqui simplificamos a persistência com debounce do quadro completo — trade-off
 * documentado para um app pessoal.
 */
const BASE = "/api";

export async function fetchBoard(): Promise<BoardPayload> {
  const res = await fetch(`${BASE}/board`);
  if (!res.ok) throw new Error(`GET /api/board → ${res.status}`);
  return (await res.json()) as BoardPayload;
}

export async function saveBoard(payload: BoardPayload): Promise<{ ok: boolean }> {
  const res = await fetch(`${BASE}/board`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`PUT /api/board → ${res.status}`);
  return (await res.json()) as { ok: boolean };
}

/** Placeholder para tipagem de Board usada no seed offline. */
export type { Board };
