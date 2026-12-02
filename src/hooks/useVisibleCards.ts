import { useMemo } from "react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import type { Card } from "@/types/trello";

/**
 * Cards visíveis após aplicar filtros (etiquetas AND + busca por texto).
 * Usado pelas três visualizações.
 */
export function useVisibleCards(): Card[] {
  const cards = useBoardStore((s) => s.cards);
  const labelFilter = useUiStore((s) => s.labelFilter);
  const search = useUiStore((s) => s.search);

  return useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((card) => {
      if (card.closed) return false;
      if (labelFilter.length > 0 && !labelFilter.every((l) => card.idLabels.includes(l))) {
        return false;
      }
      if (q && !card.name.toLowerCase().includes(q) && !card.desc.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [cards, labelFilter, search]);
}

/** Cards visíveis de uma lista (ordenados por pos). */
export function useVisibleListCards(listId: string): Card[] {
  const visible = useVisibleCards();
  return useMemo(
    () => visible.filter((c) => c.idList === listId).sort((a, b) => a.pos - b.pos),
    [visible, listId],
  );
}
