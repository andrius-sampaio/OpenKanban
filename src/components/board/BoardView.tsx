import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import { useBoardStore, orderedCards } from "@/store/board-store";
import { sortByPos } from "@/lib/position";
import { burstConfettiOnCard } from "@/lib/confetti";
import { ListColumn } from "./ListColumn";
import { CardItem } from "./CardItem";
import { ListComposer } from "./ListComposer";

/**
 * Tela do quadro Kanban.
 *
 * Evidência (REA): o Trello atual usa um motor de drag próprio baseado em
 * eventos nativos (dataTransfer/setDragImage + pointermove, estado de
 * dropTargets). Aqui usamos dnd-kit (@dnd-kit/core + sortable), que oferece a
 * mesma ergonomia de reordenação multi-container com menos código.
 */
export function BoardView() {
  const lists = useBoardStore((s) => s.lists);
  const cards = useBoardStore((s) => s.cards);
  const moveCard = useBoardStore((s) => s.moveCard);
  const moveList = useBoardStore((s) => s.moveList);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeListId, setActiveListId] = useState<string | null>(null);

  const orderedLists = useMemo(() => sortByPos(lists.filter((l) => !l.closed)), [lists]);
  const activeCard = activeId ? cards.find((c) => c.id === activeId) : null;
  const activeList = activeListId ? orderedLists.find((l) => l.id === activeListId) : null;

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
  };

  // Padrão multi-container do dnd-kit: ao cruzar para outra lista, o card é
  // "re-parentado" (movido para o fim da lista destino), e o contexto sortable
  // passa a controlar a posição visual.
  const handleDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) return;
    if (active.data.current?.type === "list") return;
    const activeList = findListIdOf(String(active.id));
    const overId = String(over.id);
    const isEndTarget = overId.endsWith("__end");
    const overList = isEndTarget
      ? overId.replace(/__end$/, "")
      : findListIdOf(overId);
    if (!activeList || !overList || activeList === overList) return;
    // Reparentar ao cruzar para outra lista (para o fim dela, ou fim se alvo é o fim).
    moveCard(String(active.id), overList, orderedCards(cards, overList).length);
  };

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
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
    const activeList = findListIdOf(String(active.id));
    const overId = String(over.id);
    const isEndTarget = overId.endsWith("__end");
    const overList = isEndTarget ? overId.replace(/__end$/, "") : findListIdOf(overId);
    if (!activeList || !overList || activeList !== overList) return;
    if (active.id === over.id) return;
    if (isEndTarget || overId === overList) {
      // Solto no espaço vazio/fim da lista → mover para o fim.
      const dest = orderedCards(cards, overList).filter((c) => c.id !== String(active.id));
      moveCard(String(active.id), overList, dest.length);
      if (overList === doneListId) burstConfettiOnCard(String(active.id));
      return;
    }
    const others = orderedCards(cards, overList).filter((c) => c.id !== String(active.id));
    const index = others.findIndex((c) => c.id === overId);
    if (index === -1) return;
    moveCard(String(active.id), overList, index);
    if (overList === doneListId) burstConfettiOnCard(String(active.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setActiveListId(null);
      }}
    >
      <SortableContext
        items={orderedLists.map((l) => l.id)}
        strategy={horizontalListSortingStrategy}
      >
        <div className="flex h-full items-start gap-3 overflow-x-auto overflow-y-hidden px-3 pb-3 pt-2">
          {orderedLists.map((list) => (
            <ListColumn key={list.id} list={list} />
          ))}
          <ListComposer />
        </div>
      </SortableContext>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2,0,0,1)" }}>
        {activeCard ? (
          <div className="w-[272px] rotate-[3deg]">
            <CardItem card={activeCard} overlay />
          </div>
        ) : null}
        {activeList ? (
          <div className="w-[272px] rotate-[2deg] rounded-xl bg-trello-list p-2 shadow-list">
            <p className="px-2 py-1 text-sm font-semibold text-trello-navy">{activeList.name}</p>
            <div className="h-16 rounded-lg bg-white/50" />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
