import { create } from "zustand";
import { uid } from "@/lib/cn";
import type { ID } from "@/types/trello";

export type ViewKind = "board" | "calendar" | "timeline" | "productivity" | "today" | "flow";

export interface Toast {
  id: string;
  kind: "info" | "success" | "error";
  message: string;
}

interface UIState {
  view: ViewKind;
  openCardId: string | null;
  menuOpen: boolean;
  labelFilter: ID[];
  search: string;
  selectedCardIds: ID[];
  toasts: Toast[];

  setView: (view: ViewKind) => void;
  openCard: (cardId: string | null) => void;
  setMenuOpen: (open: boolean) => void;
  toggleLabelFilter: (labelId: ID) => void;
  clearFilters: () => void;
  setSearch: (q: string) => void;
  toggleCardSelection: (cardId: ID) => void;
  clearCardSelection: () => void;
  pushToast: (kind: Toast["kind"], message: string) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UIState>()((set, get) => ({
  view: "board",
  openCardId: null,
  menuOpen: false,
  labelFilter: [],
  search: "",
  selectedCardIds: [],
  toasts: [],

  setView: (view) => set({ view }),
  openCard: (cardId) => set({ openCardId: cardId }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  toggleLabelFilter: (labelId) => {
    const current = get().labelFilter;
    set({
      labelFilter: current.includes(labelId)
        ? current.filter((l) => l !== labelId)
        : [...current, labelId],
    });
  },
  clearFilters: () => set({ labelFilter: [], search: "" }),
  setSearch: (search) => set({ search }),
  toggleCardSelection: (cardId) => {
    const current = get().selectedCardIds;
    set({
      selectedCardIds: current.includes(cardId)
        ? current.filter((id) => id !== cardId)
        : [...current, cardId],
    });
  },
  clearCardSelection: () => set({ selectedCardIds: [] }),
  pushToast: (kind, message) => {
    const toast: Toast = { id: uid(), kind, message };
    set((s) => ({ toasts: [...s.toasts, toast].slice(-4) }));
    setTimeout(() => get().dismissToast(toast.id), 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Atalho para componentes. */
export const toast = {
  info: (msg: string) => useUiStore.getState().pushToast("info", msg),
  success: (msg: string) => useUiStore.getState().pushToast("success", msg),
  error: (msg: string) => useUiStore.getState().pushToast("error", msg),
};
