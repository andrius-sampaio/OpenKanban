import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  closestCorners,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import { useBoardStore, orderedCards } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { sortByPos } from "@/lib/position";
import { burstConfettiOnCard } from "@/lib/confetti";
import { ListColumn } from "./ListColumn";
import { CardItem } from "./CardItem";
import { ListComposer } from "./ListComposer";
import { SelectionBar } from "./SelectionBar";

/**
 * Tela do quadro Kanban.
 *
 * Estratégia de drag:
 * - O card NÃO é movido entre listas durante o `onDragOver` (isso causava
 *   loops de atualização no store e o erro "Maximum update depth exceeded").
 * - O card só é movido no `onDragEnd`, quando o alvo já está resolvido.
 * - O `DragOverlay` garante o feedback visual do card seguindo o ponteiro.
 */
export function BoardView() {
  const lists = useBoardStore((s) => s.lists);
  const cards = useBoardStore((s) => s.cards);
  const moveCard = useBoardStore((s) => s.moveCard);
  const moveList = useBoardStore((s) => s.moveList);
  const boardId = useBoardStore((s) => s.board?.id);
  const role = useBoardStore((s) => s.board?.role);
  const readOnly = role === "viewer";
  const clearSelection = useUiStore((s) => s.clearCardSelection);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const lastOverListRef = useRef<string | null>(null);

  const orderedLists = useMemo(() => sortByPos(lists.filter((l) => !l.closed)), [lists]);
  const activeCard = activeId ? cards.find((c) => c.id === activeId) : null;
  const activeList = activeListId ? orderedLists.find((l) => l.id === activeListId) : null;

  useEffect(() => {
    clearSelection();
    return () => clearSelection();
  }, [boardId, clearSelection]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const findListIdOf = (id: string): string | null => {
    const card = cards.find((c) => c.id === id);
    if (card) return card.idList;
    return orderedLists.some((l) => l.id === id) ? id : null;
  };

  /** Última lista aberta = coluna de concluído. */
  const doneListId = orderedLists[orderedLists.length - 1]?.id ?? null;

  const handleDragStart = (e: DragStartEvent) => {
    const data = e.active.data.current;
    if (data?.type === "list") {
      setActiveListId(String(e.active.id));
      setActiveId(null);
      return;
    }
    setActiveId(String(e.active.id));
    lastOverListRef.current = null;
  };

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    lastOverListRef.current = null;

    // Reordenação de colunas
    if (active.data.current?.type === "list") {
      setActiveListId(null);
      if (!over) return;
      const overId = String(over.id);
      const overListId = overId.endsWith("__end")
        ? overId.replace(/__end$/, "")
        : findListIdOf(overId);
      if (!overListId || overListId !== String(active.id)) {
        const to = orderedLists.findIndex((l) => l.id === overListId);
        if (to !== -1) moveList(String(active.id), to);
      }
      return;
    }

    setActiveId(null);
    if (!over) return;

    const cardId = String(active.id);
    const fromListId = findListIdOf(cardId);
    const overId = String(over.id);
    const isEndTarget = overId.endsWith("__end");
    const overListId = isEndTarget ? overId.replace(/__end$/, "") : findListIdOf(overId);
    if (!fromListId || !overListId) return;

    // Coluna de concluído: permite arrastar PARA FORA, mas desabilita
    // reordenação interna para preservar o agrupamento por data de conclusão.
    if (fromListId === doneListId && overListId === doneListId) return;

    const destCards = orderedCards(cards, overListId).filter((c) => c.id !== cardId);

    // Soltou sobre a própria lista (espaço vazio) ou sobre o alvo de fim.
    if (isEndTarget || overId === overListId || overId === cardId) {
      const sameList = fromListId === overListId;
      if (sameList && overId === cardId) return;
      moveCard(cardId, overListId, destCards.length);
      if (overListId === doneListId && fromListId !== doneListId) burstConfettiOnCard(cardId);
      return;
    }

    const overIndex = destCards.findIndex((c) => c.id === overId);
    if (overIndex === -1) {
      moveCard(cardId, overListId, destCards.length);
      if (overListId === doneListId && fromListId !== doneListId) burstConfettiOnCard(cardId);
      return;
    }
    moveCard(cardId, overListId, overIndex);
    if (overListId === doneListId && fromListId !== doneListId) burstConfettiOnCard(cardId);
  };

  const collisionDetection: CollisionDetection = (args) => {
    if (args.active.data.current?.type === "list") {
      return closestCorners(args);
    }
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return closestCorners(args);
  };

  const hasCards = cards.some((c) => !c.closed);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setActiveListId(null);
        lastOverListRef.current = null;
      }}
    >
      <SortableContext
        items={orderedLists.map((l) => l.id)}
        strategy={horizontalListSortingStrategy}
      >
        <div className="flex h-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-2">
          {readOnly && (
            <div className="rounded-md bg-amber-400/95 px-3 py-1.5 text-xs font-semibold text-amber-950">
              Somente leitura — você pode visualizar, mas não editar este quadro.
            </div>
          )}
          <div className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overflow-y-hidden">
          {orderedLists.map((list) => (
            <ListColumn key={list.id} list={list} readOnly={readOnly} />
          ))}
          {!readOnly && <ListComposer />}
          {!hasCards && !readOnly && (
            <div className="w-[280px] shrink-0 rounded-xl border border-dashed border-white/40 bg-white/15 p-4 text-white backdrop-blur-sm">
              <p className="text-sm font-semibold">Comece por aqui</p>
              <p className="mt-1 text-xs text-white/85">Crie um card na primeira lista, ou abra o Menu para criar/importar quadros e usar templates.</p>
              <p className="mt-2 text-[11px] text-white/75">Dica: use a view Fluxo para ligar cards em sequência e a view Hoje para foco diário.</p>
            </div>
          )}
          </div>
        </div>
      </SortableContext>
      <SelectionBar />
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2,0,0,1)" }}>
        {activeCard ? (
          <div className="w-[272px] rotate-[3deg]">
            <CardItem card={activeCard} overlay />
          </div>
        ) : null}
        {activeList ? (
          <div className="w-[272px] rotate-[2deg] scale-[1.02] rounded-xl bg-trello-list/95 p-2 shadow-2xl ring-2 ring-trello-blue/40">
            <p className="px-2 py-1 text-sm font-semibold text-trello-navy">{activeList.name}</p>
            <div className="mx-1 mt-1 h-20 rounded-lg border-2 border-dashed border-trello-blue/30 bg-white/60" />
            <p className="px-2 pt-2 text-center text-[11px] font-medium text-trello-blue/80">
              Solte para posicionar aqui
            </p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
