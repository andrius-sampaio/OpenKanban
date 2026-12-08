import { create } from "zustand";
import { fetchBoard, saveBoard, fetchBoards, createBoard as apiCreateBoard, activateBoard, deleteBoard as apiDeleteBoard, importBoard, createBackup } from "@/lib/api";
import type { BoardSummary } from "@/lib/api";
import { isCloudEnabled } from "@/lib/supabase";
import { calcPosForInsert, sortByPos } from "@/lib/position";
import { uid, memberColor } from "@/lib/cn";
import type {
  Attachment,
  AutomationLog,
  AutomationRule,
  Board,
  Card,
  CardComment,
  CardCover,
  CheckItem,
  Checklist,
  ID,
  Label,
  LabelColor,
  List,
  Member,
} from "@/types/trello";

/** Iniciais de um nome ("Ana Souza" → "AS"). */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

export interface BoardPayload {
  board: Board;
  lists: List[];
  cards: Card[];
  schemaVersion?: number;
}

export type BoardStatus = "idle" | "loading" | "ready" | "offline" | "error";

interface BoardState {
  board: Board | null;
  lists: List[];
  cards: Card[];
  status: BoardStatus;
  saveError: string | null;
  boards: BoardSummary[];
  activeBoardId: string | null;
  lastBackupAt: string | null;

  hydrate: (payload: BoardPayload, offline: boolean) => void;
  loadBoards: () => Promise<void>;
  switchBoard: (boardId: string) => Promise<void>;
  createNewBoard: (name: string, template?: string) => Promise<void>;
  deleteActiveBoard: () => Promise<void>;
  importBoardFromPayload: (payload: BoardPayload) => Promise<void>;
  backupNow: () => Promise<void>;
  updateBoard: (patch: Partial<Board>) => void;

  // Members
  addMember: (name: string) => void;
  removeMember: (id: ID) => void;
  renameMember: (id: ID, name: string) => void;
  updateMember: (id: ID, patch: Partial<Member>) => void;
  toggleMemberLeader: (id: ID) => void;
  moveMember: (id: ID, destIndex: number) => void;

  // Lists
  addList: (name: string) => void;
  renameList: (id: ID, name: string) => void;
  deleteList: (id: ID) => void;
  moveList: (id: ID, destIndex: number) => void;

  // Cards
  createCard: (listId: ID, name: string) => Card;
  updateCard: (id: ID, patch: Partial<Card>) => void;
  moveCard: (id: ID, destListId: ID, destIndex: number) => void;
  moveCardToEnd: (id: ID, destListId: ID) => void;
  moveCards: (ids: ID[], destListId: ID) => void;
  recalcBacklogPriorities: () => void;
  archiveCard: (id: ID) => void;
  archiveCards: (ids: ID[]) => void;
  restoreCard: (id: ID) => void;
  deleteCardPermanently: (id: ID) => void;
  duplicateCard: (id: ID) => void;
  setCardCover: (id: ID, cover: Partial<CardCover>) => void;
  setCardCritical: (id: ID, critical: boolean) => void;
  addCardLink: (fromId: ID, toCardId: ID, type?: "next" | "prev") => void;
  removeCardLink: (fromId: ID, linkId: ID) => void;

  // Checklists
  addChecklist: (cardId: ID, name: string) => void;
  renameChecklist: (cardId: ID, checklistId: ID, name: string) => void;
  deleteChecklist: (cardId: ID, checklistId: ID) => void;
  moveChecklist: (cardId: ID, checklistId: ID, destIndex: number) => void;
  addCheckItem: (cardId: ID, checklistId: ID, name: string) => void;
  renameCheckItem: (cardId: ID, checklistId: ID, itemId: ID, name: string) => void;
  toggleCheckItem: (cardId: ID, checklistId: ID, itemId: ID) => void;
  deleteCheckItem: (cardId: ID, checklistId: ID, itemId: ID) => void;
  moveCheckItem: (cardId: ID, checklistId: ID, itemId: ID, destIndex: number) => void;

  // Comments
  addComment: (cardId: ID, text: string) => void;
  updateComment: (cardId: ID, commentId: ID, text: string) => void;
  clearComments: (cardId: ID) => void;

  // Attachments
  addAttachment: (cardId: ID, att: Omit<Attachment, "id" | "date" | "pos">) => void;
  deleteAttachment: (cardId: ID, attId: ID) => void;

  // Labels
  addLabel: (name: string, color: LabelColor) => void;
  updateLabel: (id: ID, patch: Partial<Label>) => void;
  deleteLabel: (id: ID) => void;
  toggleCardLabel: (cardId: ID, labelId: ID) => void;


  // Automações
  addRule: (rule: Omit<AutomationRule, "id" | "runCount">) => void;
  updateRule: (id: ID, patch: Partial<AutomationRule>) => void;
  deleteRule: (id: ID) => void;
  appendLog: (log: Omit<AutomationLog, "id">) => void;
}

export type { BoardState };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Reindexa as posições de uma coleção ordenada (espaçamento 2^14, mesmo do board). */
function reindexPos<T extends { pos: number }>(items: T[]): T[] {
  return items.map((item, i) => ({ ...item, pos: (i + 1) * 16384 }));
}

function touch(card: Card): Card {
  return { ...card, dateLastActivity: new Date().toISOString() };
}

function computeBadges(card: Card): Card["badges"] {
  const checkItems = card.checklists.flatMap((c) => c.checkItems);
  return {
    checkItems: checkItems.length,
    checkItemsChecked: checkItems.filter((i) => i.state === "complete").length,
    comments: card.comments.length,
    attachments: card.attachments.length,
    description: card.desc.trim().length > 0,
    due: card.due,
    dueComplete: card.dueComplete,
    start: card.start,
    votes: 0,
  };
}

function withBadges(card: Card): Card {
  return { ...card, badges: computeBadges(card) };
}

/** Atualiza um card aplicando a função de patch. */
function mapCard(cards: Card[], id: ID, fn: (card: Card) => Card): Card[] {
  const target = cards.find((c) => c.id === id);
  if (!target) return cards;
  const updated = fn(target);
  return cards.map((c) => (c.id === id ? updated : c));
}

/** Cards ordenados de uma lista (seletor auxiliar). */
export function orderedCards(cards: Card[], listId: ID): Card[] {
  return sortByPos(cards.filter((c) => c.idList === listId && !c.closed));
}

// ---------------------------------------------------------------------------
// Persistência (debounce) — ver nota em lib/api.ts
// ---------------------------------------------------------------------------

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistFailedNotified = false;

function schedulePersist(
  get: () => BoardState,
  set: (partial: Partial<BoardState> | ((state: BoardState) => Partial<BoardState>)) => void,
) {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(async () => {
    const { board, lists, cards } = get();
    if (!board) return;
    try {
      await saveBoard({ board, lists, cards, schemaVersion: 2 }, board.id);
      if (persistFailedNotified) {
        persistFailedNotified = false;
      }
    } catch {
      if (!persistFailedNotified) {
        persistFailedNotified = true;
        set((s) => ({
          ...s,
          saveError: "Falha ao salvar — verifique a conexão.",
        }));
      }
    }
  }, 600);
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useBoardStore = create<BoardState>()((set, get) => {
  /** Aplica um patch em todos os cards e agenda persistência. */
  const patchCards = (fn: (cards: Card[]) => Card[]) => {
    set((s) => {
      const cards = fn(s.cards);
      const dateLastActivity = new Date().toISOString();
      const board = s.board
        ? { ...s.board, dateLastActivity }
        : s.board;
      return { ...s, cards, board };
    });
    schedulePersist(get, set);
  };

  /** Aplica um patch no board. */
  const patchBoard = (patch: Partial<Board>) => {
    set((s) => (s.board ? { ...s, board: { ...s.board, ...patch } } : s));
    schedulePersist(get, set);
  };

  return {
    board: null,
    lists: [],
    cards: [],
    status: "idle",
    saveError: null,
    boards: [],
    activeBoardId: null,
    lastBackupAt: null,

    hydrate: (payload, offline) => {
      // Exclusão automática: remove cards arquivados há mais de 30 dias no carregamento.
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const cards = payload.cards
        .filter(
          (c) => !(c.closed && c.archivedAt && new Date(c.archivedAt).getTime() < cutoff),
        )
        .map((c) => ({
          ...c,
          // Ponto de partida do "parado desde" para cards existentes.
          listEntries: c.listEntries ?? { [c.idList]: c.dateLastActivity },
          links: c.links ?? [],
          critical: c.critical ?? false,
        }));
      set({
        board: payload.board,
        lists: payload.lists,
        cards,
        status: offline ? "offline" : "ready",
        activeBoardId: payload.board?.id ?? null,
      });
      // Cache local do último quadro (para o PWA abrir offline).
      try {
        if (payload.board?.id) {
          localStorage.setItem(
            `openkanban:lastBoard:${payload.board.id}`,
            JSON.stringify({ schemaVersion: 2, board: payload.board, lists: payload.lists, cards }),
          );
        }
      } catch {
        // cache é opcional
      }
      // Recalcula o ranking de prioridade do Backlog no carregamento.
      get().recalcBacklogPriorities();
    },

    loadBoards: async () => {
      try {
        const data = await fetchBoards();
        set({ boards: data.boards, activeBoardId: data.activeBoardId });
      } catch {
        // offline/demo: mantém estado atual
      }
    },

    switchBoard: async (boardId) => {
      set({ status: "loading" });
      try {
        await activateBoard(boardId);
        const payload = await fetchBoard(boardId);
        get().hydrate(payload, false);
        await get().loadBoards();
      } catch {
        set({ status: "error" });
      }
    },

    createNewBoard: async (name, template = "blank") => {
      const res = await apiCreateBoard({ name, template });
      await get().loadBoards();
      await get().switchBoard(res.board.id);
    },

    deleteActiveBoard: async () => {
      const id = get().activeBoardId ?? get().board?.id;
      if (!id) return;
      await apiDeleteBoard(id);
      const data = await fetchBoards();
      set({ boards: data.boards, activeBoardId: data.activeBoardId });
      if (data.activeBoardId) {
        const payload = await fetchBoard(data.activeBoardId);
        get().hydrate(payload, false);
      }
    },

    importBoardFromPayload: async (payload) => {
      await importBoard(payload);
      const data = await fetchBoards();
      set({ boards: data.boards, activeBoardId: data.activeBoardId });
      if (data.activeBoardId) {
        const p = await fetchBoard(data.activeBoardId);
        get().hydrate(p, false);
      }
    },

    backupNow: async () => {
      const res = await createBackup();
      set({ lastBackupAt: res.createdAt });
    },

    updateBoard: patchBoard,

    // -------------------------------------------------------------- Members
    addMember: (name) => {
      const { board } = get();
      const trimmed = name.trim();
      if (!board || !trimmed) return;
      const member: Member = {
        id: uid(),
        username: trimmed.toLowerCase().replace(/\s+/g, ""),
        fullName: trimmed,
        initials: initialsOf(trimmed),
        avatarColor: memberColor(trimmed),
      };
      patchBoard({ members: [...board.members, member] });
    },

    removeMember: (id) => {
      patchBoard({
        members: get().board?.members.filter((m) => m.id !== id) ?? [],
      });
      patchCards((cards) =>
        cards.map((c) =>
          c.idMembers.includes(id)
            ? { ...c, idMembers: c.idMembers.filter((m) => m !== id) }
            : c,
        ),
      );
    },

    renameMember: (id, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      patchBoard({
        members:
          get().board?.members.map((m) =>
            m.id === id
              ? { ...m, fullName: trimmed, initials: initialsOf(trimmed), username: trimmed.toLowerCase().replace(/\s+/g, "") }
              : m,
          ) ?? [],
      });
    },

    updateMember: (id, patch) => {
      patchBoard({
        members: get().board?.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) ?? [],
      });
    },

    toggleMemberLeader: (id) => {
      const { board } = get();
      if (!board) return;
      const member = board.members.find((m) => m.id === id);
      if (!member) return;
      patchBoard({
        members: board.members.map((m) =>
          m.id === id ? { ...m, isLeader: !m.isLeader } : m,
        ),
      });
    },

    moveMember: (id, destIndex) => {
      const { board } = get();
      if (!board) return;
      const members = [...board.members];
      const from = members.findIndex((m) => m.id === id);
      if (from === -1) return;
      const [moving] = members.splice(from, 1);
      const clamped = Math.min(Math.max(destIndex, 0), members.length);
      members.splice(clamped, 0, moving);
      patchBoard({ members });
    },

    // ---------------------------------------------------------------- Lists
    addList: (name) => {
      const { lists, board } = get();
      if (!board) return;
      const pos = calcPosForInsert(sortByPos(lists), lists.length);
      const list: List = {
        id: uid(),
        name: name.trim() || "Nova lista",
        closed: false,
        idBoard: board.id,
        pos,
        subscribed: false,
      };
      set((s) => ({ ...s, lists: [...s.lists, list] }));
      schedulePersist(get, set);
    },

    renameList: (id, name) => {
      set((s) => ({
        ...s,
        lists: s.lists.map((l) => (l.id === id ? { ...l, name } : l)),
      }));
      schedulePersist(get, set);
    },

    deleteList: (id) => {
      set((s) => ({
        ...s,
        lists: s.lists.filter((l) => l.id !== id),
        cards: s.cards.filter((c) => c.idList !== id),
      }));
      schedulePersist(get, set);
      get().recalcBacklogPriorities();
    },

    moveList: (id, destIndex) => {
      const { lists } = get();
      const open = sortByPos(lists.filter((l) => !l.closed));
      const moving = open.find((l) => l.id === id);
      if (!moving) return;
      const rest = open.filter((l) => l.id !== id);
      const clamped = Math.min(Math.max(destIndex, 0), rest.length);
      const reordered = reindexPos([...rest.slice(0, clamped), moving, ...rest.slice(clamped)]);
      const byId = new Map(reordered.map((l) => [l.id, l.pos]));
      set((s) => ({
        ...s,
        lists: s.lists.map((l) => (byId.has(l.id) ? { ...l, pos: byId.get(l.id)! } : l)),
      }));
      schedulePersist(get, set);
      get().recalcBacklogPriorities();
    },

    // ---------------------------------------------------------------- Cards
    createCard: (listId, name) => {
      const { cards, board } = get();
      const listCards = orderedCards(cards, listId);
      const pos = calcPosForInsert(listCards, listCards.length);
      const idShort = cards.reduce((m, c) => Math.max(m, c.idShort), 0) + 1;
      const card: Card = {
        id: uid(),
        idShort,
        idBoard: board?.id ?? "",
        idList: listId,
        name: name.trim(),
        desc: "",
        closed: false,
        pos,
        due: null,
        dueComplete: false,
        start: null,
        idLabels: [],
        idMembers: [],
        cover: { idAttachment: null, color: null, size: "normal", brightness: "light" },
        idAttachmentCover: null,
        badges: {
          checkItems: 0,
          checkItemsChecked: 0,
          comments: 0,
          attachments: 0,
          description: false,
          due: null,
          dueComplete: false,
          start: null,
          votes: 0,
        },
        checklists: [],
        attachments: [],
        comments: [],
        dateLastActivity: new Date().toISOString(),
      };
      set((s) => ({ ...s, cards: [...s.cards, card] }));
      schedulePersist(get, set);
      get().recalcBacklogPriorities();
      return card;
    },

    updateCard: (id, patch) => {
      patchCards((cards) =>
        mapCard(cards, id, (c) => {
          const merged: Partial<Card> = { ...patch };
          // Registra em qual lista o card foi concluído (para reverter ao sair).
          if (patch.dueComplete === true && !c.dueComplete) {
            merged.dueCompleteListId = c.idList;
          } else if (patch.dueComplete === false && c.dueComplete) {
            merged.dueCompleteListId = undefined;
          }
          return withBadges(touch({ ...c, ...merged }));
        }),
      );
    },

    moveCard: (id, destListId, destIndex) => {
      const { cards } = get();
      const card = cards.find((c) => c.id === id);
      if (!card) return;
      const destCards = orderedCards(cards, destListId).filter((c) => c.id !== id);
      const pos = calcPosForInsert(destCards, destIndex, card.pos);
      // Reversão automática: ao sair da lista onde foi concluído, o sinal de
      // conclusão é desfeito (evita mover "sem querer" e ficar preso).
      const leavingCompletedList =
        card.dueComplete &&
        Boolean(card.dueCompleteListId) &&
        card.idList === card.dueCompleteListId &&
        destListId !== card.idList;
      patchCards((all) =>
        mapCard(all, id, (c) => {
          // Contador de "parado desde": preserva a entrada anterior se o card
          // voltar para uma lista onde já esteve (anti-fraude).
          const entries = c.listEntries ?? { [c.idList]: c.dateLastActivity };
          const listEntries =
            destListId !== c.idList && !entries[destListId]
              ? { ...entries, [destListId]: new Date().toISOString() }
              : entries;
          return withBadges(
            touch({
              ...c,
              idList: destListId,
              pos,
              listEntries,
              ...(leavingCompletedList
                ? { dueComplete: false, dueCompleteListId: undefined }
                : {}),
            }),
          );
        }),
      );
      get().recalcBacklogPriorities();
    },

    moveCardToEnd: (id, destListId) => {
      const { cards } = get();
      const destCards = orderedCards(cards, destListId).filter((c) => c.id !== id);
      const index = destCards.length;
      get().moveCard(id, destListId, index);
    },

    moveCards: (ids, destListId) => {
      for (const id of ids) {
        const { cards } = get();
        const destCards = orderedCards(cards, destListId).filter((c) => c.id !== id);
        get().moveCard(id, destListId, destCards.length);
      }
    },

    /** Recalcula P1..Pn dos cards do Backlog (primeira lista aberta) pela ordem. */
    recalcBacklogPriorities: () => {
      const { lists, cards } = get();
      const backlog = sortByPos(lists.filter((l) => !l.closed))[0];
      if (!backlog) return;
      const ordered = orderedCards(cards, backlog.id);
      const rankById = new Map(ordered.map((c, i) => [c.id, i + 1]));
      let changed = false;
      const next = cards.map((c) => {
        const rank = rankById.get(c.id);
        if (rank === undefined) return c;
        if (c.backlogPriority !== rank) {
          changed = true;
          return { ...c, backlogPriority: rank };
        }
        return c;
      });
      if (!changed) return;
      set((s) => ({ ...s, cards: next }));
      schedulePersist(get, set);
    },

    archiveCard: (id) => {
      // Arquivar = marcar como fechado + registrar a data (exclusão automática em 30 dias).
      patchCards((cards) =>
        mapCard(cards, id, (c) =>
          touch({ ...c, closed: true, archivedAt: new Date().toISOString() }),
        ),
      );
      get().recalcBacklogPriorities();
    },

    archiveCards: (ids) => {
      const set = new Set(ids);
      if (set.size === 0) return;
      const archivedAt = new Date().toISOString();
      patchCards((cards) =>
        cards.map((c) => (set.has(c.id) ? touch({ ...c, closed: true, archivedAt }) : c)),
      );
      get().recalcBacklogPriorities();
    },

    restoreCard: (id) => {
      patchCards((cards) =>
        mapCard(cards, id, (c) => touch({ ...c, closed: false, archivedAt: undefined })),
      );
      get().recalcBacklogPriorities();
    },

    deleteCardPermanently: (id) => {
      patchCards((cards) => cards.filter((c) => c.id !== id));
      get().recalcBacklogPriorities();
    },

    duplicateCard: (id) => {
      const { cards } = get();
      const source = cards.find((c) => c.id === id);
      if (!source) return;
      const listCards = orderedCards(cards, source.idList);
      const pos = calcPosForInsert(listCards, listCards.length);
      const idShort = cards.reduce((m, c) => Math.max(m, c.idShort), 0) + 1;
      const copy: Card = {
        ...structuredClone(source),
        id: uid(),
        idShort,
        pos,
        name: `${source.name} (cópia)`,
        closed: false,
        archivedAt: undefined,
        checklists: source.checklists.map((chk) => ({
          ...chk,
          id: uid(),
          checkItems: chk.checkItems.map((ci) => ({ ...ci, id: uid(), state: "incomplete" })),
        })),
        comments: [],
        dateLastActivity: new Date().toISOString(),
      };
      copy.badges = computeBadges(copy);
      set((s) => ({ ...s, cards: [...s.cards, copy] }));
      schedulePersist(get, set);
    },

    setCardCover: (id, coverPatch) =>
      patchCards((cards) =>
        mapCard(cards, id, (c) =>
          withBadges(touch({ ...c, cover: { ...c.cover, ...coverPatch } })),
        ),
      ),

    setCardCritical: (id, critical) =>
      patchCards((cards) => mapCard(cards, id, (c) => touch({ ...c, critical }))),

    addCardLink: (fromId, toCardId, type = "next") =>
      patchCards((cards) =>
        mapCard(cards, fromId, (c) => {
          const links = c.links ?? [];
          if (fromId === toCardId || links.some((l) => l.toCardId === toCardId && l.type === type)) return c;
          return touch({ ...c, links: [...links, { id: uid(), toCardId, type }] });
        }),
      ),

    removeCardLink: (fromId, linkId) =>
      patchCards((cards) =>
        mapCard(cards, fromId, (c) => touch({ ...c, links: (c.links ?? []).filter((l) => l.id !== linkId) })),
      ),

    // ----------------------------------------------------------- Checklists
    addChecklist: (cardId, name) => {
      const checklist: Checklist = {
        id: uid(),
        name: name.trim() || "Checklist",
        idBoard: get().board?.id ?? "",
        idCard: cardId,
        pos: 16384,
        checkItems: [],
      };
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(touch({ ...c, checklists: [...c.checklists, checklist] }))
            : c,
        ),
      );
    },

    renameChecklist: (cardId, checklistId, name) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? touch({
                ...c,
                checklists: c.checklists.map((chk) =>
                  chk.id === checklistId ? { ...chk, name } : chk,
                ),
              })
            : c,
        ),
      ),

    deleteChecklist: (cardId, checklistId) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(
                touch({
                  ...c,
                  checklists: c.checklists.filter((chk) => chk.id !== checklistId),
                }),
              )
            : c,
        ),
      ),

    moveChecklist: (cardId, checklistId, destIndex) =>
      patchCards((cards) =>
        cards.map((c) => {
          if (c.id !== cardId) return c;
          const sorted = sortByPos(c.checklists);
          const moving = sorted.find((chk) => chk.id === checklistId);
          if (!moving) return c;
          const rest = sorted.filter((chk) => chk.id !== checklistId);
          const clamped = Math.min(Math.max(destIndex, 0), rest.length);
          const next = reindexPos([...rest.slice(0, clamped), moving, ...rest.slice(clamped)]);
          return touch({ ...c, checklists: next });
        }),
      ),

    addCheckItem: (cardId, checklistId, name) => {
      const item: CheckItem = {
        id: uid(),
        name: name.trim(),
        pos: 16384,
        state: "incomplete",
        due: null,
      };
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(
                touch({
                  ...c,
                  checklists: c.checklists.map((chk) =>
                    chk.id === checklistId
                      ? { ...chk, checkItems: [...chk.checkItems, item] }
                      : chk,
                  ),
                }),
              )
            : c,
        ),
      );
    },

    toggleCheckItem: (cardId, checklistId, itemId) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(
                touch({
                  ...c,
                  checklists: c.checklists.map((chk) =>
                    chk.id === checklistId
                      ? {
                          ...chk,
                          checkItems: chk.checkItems.map((ci) =>
                            ci.id === itemId
                              ? {
                                  ...ci,
                                  state:
                                    ci.state === "complete" ? "incomplete" : "complete",
                                }
                              : ci,
                          ),
                        }
                      : chk,
                  ),
                }),
              )
            : c,
        ),
      ),

    renameCheckItem: (cardId, checklistId, itemId, name) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? touch({
                ...c,
                checklists: c.checklists.map((chk) =>
                  chk.id === checklistId
                    ? {
                        ...chk,
                        checkItems: chk.checkItems.map((ci) =>
                          ci.id === itemId ? { ...ci, name } : ci,
                        ),
                      }
                    : chk,
                ),
              })
            : c,
        ),
      ),

    moveCheckItem: (cardId, checklistId, itemId, destIndex) =>
      patchCards((cards) =>
        cards.map((c) => {
          if (c.id !== cardId) return c;
          return touch({
            ...c,
            checklists: c.checklists.map((chk) => {
              if (chk.id !== checklistId) return chk;
              const sorted = sortByPos(chk.checkItems);
              const moving = sorted.find((ci) => ci.id === itemId);
              if (!moving) return chk;
              const rest = sorted.filter((ci) => ci.id !== itemId);
              const clamped = Math.min(Math.max(destIndex, 0), rest.length);
              const next = reindexPos([...rest.slice(0, clamped), moving, ...rest.slice(clamped)]);
              return { ...chk, checkItems: next };
            }),
          });
        }),
      ),

    deleteCheckItem: (cardId, checklistId, itemId) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(
                touch({
                  ...c,
                  checklists: c.checklists.map((chk) =>
                    chk.id === checklistId
                      ? { ...chk, checkItems: chk.checkItems.filter((ci) => ci.id !== itemId) }
                      : chk,
                  ),
                }),
              )
            : c,
        ),
      ),

    // -------------------------------------------------------------- Comments
    addComment: (cardId, text) => {
      const comment: CardComment = {
        id: uid(),
        idMember: "m-you",
        memberName: "Você",
        memberInitials: "VC",
        memberColor: memberColor("you"),
        text: text.trim(),
        date: new Date().toISOString(),
      };
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(touch({ ...c, comments: [...c.comments, comment] }))
            : c,
        ),
      );
    },

    updateComment: (cardId, commentId, text) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? touch({
                ...c,
                comments: c.comments.map((cm) =>
                  cm.id === commentId ? { ...cm, text: text.trim() } : cm,
                ),
              })
            : c,
        ),
      ),

    clearComments: (cardId) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId ? withBadges(touch({ ...c, comments: [] })) : c,
        ),
      ),

    // ----------------------------------------------------------- Attachments
    addAttachment: (cardId, att) => {
      const attachment: Attachment = {
        ...att,
        id: uid(),
        date: new Date().toISOString(),
        pos: 16384,
      };
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(touch({ ...c, attachments: [...c.attachments, attachment] }))
            : c,
        ),
      );
    },

    deleteAttachment: (cardId, attId) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(
                touch({
                  ...c,
                  attachments: c.attachments.filter((a) => a.id !== attId),
                  idAttachmentCover:
                    c.idAttachmentCover === attId ? null : c.idAttachmentCover,
                }),
              )
            : c,
        ),
      ),

    // ---------------------------------------------------------------- Labels
    addLabel: (name, color) => {
      const { board } = get();
      if (!board) return;
      const label: Label = { id: uid(), idBoard: board.id, name: name.trim(), color };
      patchBoard({ labels: [...board.labels, label] });
    },

    updateLabel: (id, patch) =>
      patchBoard({
        labels: get().board?.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)) ?? [],
      }),

    deleteLabel: (id) => {
      patchBoard({
        labels: get().board?.labels.filter((l) => l.id !== id) ?? [],
      });
      patchCards((cards) =>
        cards.map((c) => ({
          ...c,
          idLabels: c.idLabels.filter((l) => l !== id),
        })),
      );
    },

    toggleCardLabel: (cardId, labelId) =>
      patchCards((cards) =>
        cards.map((c) =>
          c.id === cardId
            ? withBadges(
                touch({
                  ...c,
                  idLabels: c.idLabels.includes(labelId)
                    ? c.idLabels.filter((l) => l !== labelId)
                    : [...c.idLabels, labelId],
                }),
              )
            : c,
        ),
      ),

    // ------------------------------------------------------------ Automações
    addRule: (rule) => {
      const { board } = get();
      if (!board) return;
      patchBoard({ automations: [...board.automations, { ...rule, id: uid(), runCount: 0 }] });
    },

    updateRule: (id, patch) =>
      patchBoard({
        automations:
          get().board?.automations.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? [],
      }),

    deleteRule: (id) =>
      patchBoard({
        automations: get().board?.automations.filter((r) => r.id !== id) ?? [],
      }),

    appendLog: (log) => {
      const { board } = get();
      if (!board) return;
      patchBoard({
        automationLogs: [{ ...log, id: uid() }, ...board.automationLogs].slice(0, 50),
      });
    },
  };
});

// ---------------------------------------------------------------------------
// Carga inicial (usada pelo QueryProvider / App)
// ---------------------------------------------------------------------------

export async function loadBoardIntoStore(): Promise<boolean> {
  const store = useBoardStore;
  store.setState({ status: "loading" });
  try {
    const payload = await fetchBoard();
    store.getState().hydrate(payload, false);
    await store.getState().loadBoards();
    return true;
  } catch (err) {
    // No modo nuvem, tenta abrir o último quadro em cache (PWA offline).
    if (isCloudEnabled) {
      const activeId = localStorage.getItem("openkanban:activeBoardId");
      const raw = activeId ? localStorage.getItem(`openkanban:lastBoard:${activeId}`) : null;
      if (raw) {
        try {
          const cached = JSON.parse(raw) as BoardPayload;
          store.getState().hydrate(cached, true);
          return false;
        } catch {
          // cache inválido: segue para erro
        }
      }
      store.setState({ status: "error" });
      throw err;
    }
    // Fallback: seed local para o app funcionar offline (modo demo)
    const [boardSeed, listsSeed, cardsSeed] = await Promise.all([
      import("../../shared/board-seed.json"),
      import("../../shared/lists-seed.json"),
      import("../../shared/cards-seed.json"),
    ]);
    store
      .getState()
      .hydrate(
        {
          board: boardSeed.default as unknown as Board,
          lists: listsSeed.default as unknown as List[],
          cards: cardsSeed.default as unknown as Card[],
        },
        true,
      );
    return false;
  }
}
