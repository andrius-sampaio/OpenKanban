import { useMemo, useState } from "react";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MoreHorizontal } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { sortByPos } from "@/lib/position";
import { useVisibleListCards } from "@/hooks/useVisibleCards";
import { CardItem } from "./CardItem";
import { CardComposer } from "./CardComposer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import type { Card, List } from "@/types/trello";

export function ListColumn({ list, readOnly = false }: { list: List; readOnly?: boolean }) {
  const renameList = useBoardStore((s) => s.renameList);
  const deleteList = useBoardStore((s) => s.deleteList);
  const lists = useBoardStore((s) => s.lists);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list.name);

  const listCards = useVisibleListCards(list.id);
  const cardIds = useMemo(() => listCards.map((c) => c.id), [listCards]);
  const endTargetId = `${list.id}__end`;

  // Lista arrastável (reordenar colunas): clique no cabeçalho e arraste.
  const {
    attributes,
    listeners,
    setNodeRef,
    isDragging,
    transform,
    transition,
  } = useSortable({
    id: list.id,
    data: { type: "list", list },
    disabled: readOnly,
  });

  // Coluna de concluído = última lista aberta do quadro.
  const isDoneList = useMemo(() => {
    const open = sortByPos(lists.filter((l) => !l.closed));
    return open.length > 0 && open[open.length - 1].id === list.id;
  }, [lists, list.id]);

  // Agrupa por data de conclusão (entrada na lista) na coluna de concluído.
  const doneGroups = useMemo(() => {
    if (!isDoneList) return null;
    const map = new Map<string, Card[]>();
    for (const c of listCards) {
      const doneAt = c.listEntries?.[list.id] ?? c.dateLastActivity;
      const key = doneAt.slice(0, 10);
      const group = map.get(key) ?? [];
      group.push(c);
      map.set(key, group);
    }
    return [...map.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([date, cards]) => ({ date, cards }));
  }, [isDoneList, listCards, list.id]);

  // Inclui todos os cards no contexto sortable (inclusive na coluna de concluído)
  // para permitir arrastar cards para outras colunas.
  const sortableItems = useMemo(() => [...cardIds, endTargetId], [cardIds, endTargetId]);

  const commitName = () => {
    setEditing(false);
    const trimmed = name.trim();
    if (trimmed && trimmed !== list.name) renameList(list.id, trimmed);
    else setName(list.name);
  };

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex max-h-full w-[272px] shrink-0 flex-col rounded-xl border border-white/60 border-b-2 border-b-black/10 bg-trello-list shadow-list transition-[box-shadow,transform,opacity] duration-200",
        isDragging && "border-2 border-dashed border-trello-blue/60 bg-trello-blue/10 opacity-70 shadow-none",
      )}
    >
      {/* Cabeçalho da lista — arraste aqui para reordenar colunas */}
      <header
        {...attributes}
        {...listeners}
        className={cn("flex touch-none items-start gap-1 px-2 pb-0.5 pt-2", readOnly ? "cursor-default" : "cursor-grab active:cursor-grabbing")}
        data-testid="list-header"
        title="Arraste para reordenar colunas"
      >
        {editing ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitName();
              if (e.key === "Escape") {
                setName(list.name);
                setEditing(false);
              }
            }}
            className="w-full rounded-md border-2 border-trello-blue bg-white px-2 py-1 text-sm font-semibold text-trello-navy outline-none"
          />
        ) : (
          <h2
            data-testid="list-name"
            onClick={() => !readOnly && setEditing(true)}
            className="flex-1 cursor-pointer select-none truncate rounded-md px-2 py-1 text-sm font-semibold text-trello-navy hover:bg-black/5"
            title={readOnly ? undefined : "Clique para renomear"}
          >
            {list.name}
            <span className="ml-1.5 text-trello-faint">{listCards.length}</span>
          </h2>
        )}
        {!readOnly && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="grid h-7 w-7 place-items-center rounded-md text-trello-muted hover:bg-black/10"
              aria-label="Ações da lista"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(true)}>Renomear lista</DropdownMenuItem>
            <DropdownMenuItem
              className="text-red-600 focus:bg-red-50 focus:text-red-600"
              onClick={() => deleteList(list.id)}
            >
              Excluir lista
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
      </header>

      {/* Cards — testid espelhando list-cards do Trello */}
      <div className="flex min-h-[8px] flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden px-2 py-1">
        <SortableContext items={sortableItems} strategy={verticalListSortingStrategy}>
          {doneGroups ? (
            <div data-testid="list-cards" className="flex flex-col gap-2">
              {doneGroups.map((group) => (
                <div key={group.date} className="flex flex-col gap-2">
                  <span className="px-1 pt-1 text-[11px] font-bold uppercase tracking-wide text-trello-faint">
                    {formatDoneGroup(group.date)}
                  </span>
                  <ol className="flex flex-col gap-2">
                    {group.cards.map((card) => (
                      <CardItem key={card.id} card={card} readOnly={readOnly} />
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          ) : (
            <ol data-testid="list-cards" className="flex flex-col gap-2">
              {listCards.map((card) => (
                <CardItem key={card.id} card={card} readOnly={readOnly} />
              ))}
            </ol>
          )}
          <EndOfListDropTarget id={endTargetId} />
        </SortableContext>
      </div>

      {!readOnly && (
        <div className="p-2 pt-0">
          <CardComposer listId={list.id} />
        </div>
      )}
    </section>
  );
}

/** Rótulo do grupo de data de conclusão: Hoje, Ontem ou dd/mm/aaaa. */
function formatDoneGroup(dateKey: string): string {
  const d = parseISO(`${dateKey}T12:00:00`);
  if (isToday(d)) return "Hoje";
  if (isYesterday(d)) return "Ontem";
  return format(d, "dd/MM/yyyy", { locale: ptBR });
}

/** Alvo invisível de fim de lista: permite soltar o card no espaço vazio abaixo dos cards. */
function EndOfListDropTarget({ id }: { id: string }) {
  const { setNodeRef } = useSortable({ id, data: { type: "list-end" } });
  return <div ref={setNodeRef} className="h-2 shrink-0" aria-hidden />;
}
