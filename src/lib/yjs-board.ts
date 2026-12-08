import * as Y from "yjs";
import type { BoardPayload } from "@/store/board-store";
import type { Board, Card, List } from "@/types/trello";

const BOARD_KEY = "board";
const LISTS_KEY = "lists";
const CARDS_KEY = "cards";

function deepEqual(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function syncMap(target: Y.Map<unknown>, obj: Record<string, unknown>, skip: Set<string> = new Set()) {
  for (const [key, value] of Object.entries(obj)) {
    if (skip.has(key)) continue;
    if (!deepEqual(target.get(key), value)) target.set(key, value);
  }
  for (const key of [...target.keys()]) {
    if (skip.has(key)) continue;
    if (!(key in obj)) target.delete(key);
  }
}

function syncEntities(target: Y.Map<unknown>, items: Array<{ id: string }>) {
  const ids = new Set(items.map((item) => item.id));
  for (const item of items) {
    let map = target.get(item.id);
    if (!(map instanceof Y.Map)) {
      map = new Y.Map();
      target.set(item.id, map);
    }
    syncMap(map as Y.Map<unknown>, item as unknown as Record<string, unknown>);
  }
  for (const id of [...target.keys()]) {
    if (!ids.has(id)) target.delete(id);
  }
}

/** Cria um documento Yjs a partir do estado do quadro. */
export function createBoardDoc(payload: BoardPayload): Y.Doc {
  const doc = new Y.Doc();
  doc.transact(() => {
    const { role: _role, ...board } = payload.board as Board & { role?: string };
    syncMap(doc.getMap(BOARD_KEY), board as unknown as Record<string, unknown>, new Set(["role"]));
    syncEntities(doc.getMap(LISTS_KEY), payload.lists as unknown as Array<{ id: string }>);
    syncEntities(doc.getMap(CARDS_KEY), payload.cards as unknown as Array<{ id: string }>);
  }, "init");
  return doc;
}

/** Aplica o estado do store no documento (mantendo merge por campo). */
export function applyPayloadToDoc(doc: Y.Doc, payload: BoardPayload) {
  doc.transact(() => {
    const { role: _role, ...board } = payload.board as Board & { role?: string };
    syncMap(doc.getMap(BOARD_KEY), board as unknown as Record<string, unknown>, new Set(["role"]));
    syncEntities(doc.getMap(LISTS_KEY), payload.lists as unknown as Array<{ id: string }>);
    syncEntities(doc.getMap(CARDS_KEY), payload.cards as unknown as Array<{ id: string }>);
  }, "store");
}

/** Reconstrói o payload a partir do documento. */
export function docToPayload(doc: Y.Doc): BoardPayload {
  const board = doc.getMap(BOARD_KEY).toJSON() as Board;
  const lists = [...doc.getMap(LISTS_KEY).values()]
    .filter((v): v is Y.Map<unknown> => v instanceof Y.Map)
    .map((v) => v.toJSON() as unknown as List);
  const cards = [...doc.getMap(CARDS_KEY).values()]
    .filter((v): v is Y.Map<unknown> => v instanceof Y.Map)
    .map((v) => v.toJSON() as unknown as Card);
  return { schemaVersion: 2, board, lists, cards };
}

export function encodeUpdate(update: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < update.length; i += chunk) {
    binary += String.fromCharCode(...update.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function decodeUpdate(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
