import { useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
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
  const lastOverListRef = useRef<string | null>(null);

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
      lastOverListRef.current = null;
      return;
    }
    setActiveId(String(e.active.id));
    const from = findListIdOf(String(e.active.id));
    lastOverListRef.current = from;
  };

  // Padrão multi-container do dnd-kit: ao cruzar para outra lista, o card é
  // "re-parentado" para a lista destino. Mantemos simples (só no cruzamento)
  // para evitar loops de re-render ao mover entre colunas.
  const handleDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) return;
    if (active.data.current?.type === "list") return;
    const activeListId = findListIdOf(String(active.id));
    const overId = String(over.id);
    const isEndTarget = overId.endsWith("__end");
    const overListId = isEndTarget ? overId.replace(/__end$/, "") : findListIdOf(overId);
    if (!activeListId || !overListId || activeListId === overListId) return;
    if (lastOverListRef.current === overListId) return;
    lastOverListRef.current = overListId;
    moveCard(String(active.id), overListId, orderedCards(cards, overListId).length);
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
    lastOverListRef.current = null;
    if (!over) return;
    const fromListId = findListIdOf(String(active.id));
    const overId = String(over.id);
    const isEndTarget = overId.endsWith("__end");
    const overListId = isEndTarget ? overId.replace(/__end$/, "") : findListIdOf(overId);
    if (!fromListId || !overListId) return;

    // Se soltou na mesma posição, nada a fazer.
    if (fromListId === overListId && active.id === over.id) return;

    if (isEndTarget || overId === overListId) {
      const dest = orderedCards(cards, overListId).filter((c) => c.id !== String(active.id));
      moveCard(String(active.id), overListId, dest.length);
      if (overListId === doneListId && fromListId !== doneListId) burstConfettiOnCard(String(active.id));
      return;
    }

    const others = orderedCards(cards, overListId).filter((c) => c.id !== String(active.id));
    const index = others.findIndex((c) => c.id === overId);
    if (index === -1) {
      // fallback: se não achou alvo específico, move para o fim da lista destino
      moveCard(String(active.id), overListId, others.length);
      if (overListId === doneListId && fromListId !== doneListId) burstConfettiOnCard(String(active.id));
      return;
    }
    moveCard(String(active.id), overListId, index);
    if (overListId === doneListId && fromListId !== doneListId) burstConfettiOnCard(String(active.id));
  };

  const hasCards = cards.some((c) => !c.closed);

  const collisionDetection: CollisionDetection = (args) => {
    if (args.active.data.current?.type === "list") {
      return closestCorners(args);
    }
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return closestCorners(args);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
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
        <div className="flex h-full items-start gap-3 overflow-x-auto overflow-y-hidden px-3 pb-3 pt-2">
          {orderedLists.map((list) => (
            <ListColumn key={list.id} list={list} />
          ))}
          <ListComposer />
          {!hasCards && (
            <div className="w-[280px] shrink-0 rounded-xl border border-dashed border-white/40 bg-white/15 p-4 text-white backdrop-blur-sm">
              <p className="text-sm font-semibold">Comece por aqui</p>
              <p className="mt-1 text-xs text-white/85">Crie um card na primeira lista, ou abra o Menu para criar/importar quadros e usar templates.</p>
              <p className="mt-2 text-[11px] text-white/75">Dica: use a view Fluxo para ligar cards em sequência e a view Hoje para foco diário.</p>
            </div>
          )}
        </div>
      </SortableContext>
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
