import { useRef, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckSquare, ChevronDown, ChevronRight, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { Progress } from "@/components/ui/progress";
import { sortByPos } from "@/lib/position";
import { burstConfetti } from "@/lib/confetti";
import { cn } from "@/lib/cn";
import type { Card, Checklist, CheckItem } from "@/types/trello";

/**
 * Conjunto de checklists do card com reordenação (arrastar checklist) e itens
 * recolhíveis, renomeáveis e reordenáveis.
 */
export function CardChecklists({ card }: { card: Card }) {
  const moveChecklist = useBoardStore((s) => s.moveChecklist);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const ordered = sortByPos(card.checklists);

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = ordered.findIndex((c) => c.id === active.id);
    const to = ordered.findIndex((c) => c.id === over.id);
    if (from === -1 || to === -1) return;
    moveChecklist(card.id, String(active.id), to);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ordered.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col">
          {ordered.map((checklist) => (
            <ChecklistSection key={checklist.id} card={card} checklist={checklist} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

/** Checklist individual: título editável, recolher/expandir e itens arrastáveis. */
function ChecklistSection({ card, checklist }: { card: Card; checklist: Checklist }) {
  const addCheckItem = useBoardStore((s) => s.addCheckItem);
  const renameChecklist = useBoardStore((s) => s.renameChecklist);
  const renameCheckItem = useBoardStore((s) => s.renameCheckItem);
  const toggleCheckItem = useBoardStore((s) => s.toggleCheckItem);
  const deleteCheckItem = useBoardStore((s) => s.deleteCheckItem);
  const deleteChecklist = useBoardStore((s) => s.deleteChecklist);
  const moveCheckItem = useBoardStore((s) => s.moveCheckItem);

  const [collapsed, setCollapsed] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(checklist.name);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemDraft, setItemDraft] = useState("");
  const [composing, setComposing] = useState(false);
  const [text, setText] = useState("");
  const progressRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const orderedItems = sortByPos(checklist.checkItems);

  const total = orderedItems.length;
  const done = orderedItems.filter((i) => i.state === "complete").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: checklist.id, data: { type: "checklist" } });

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== checklist.name) renameChecklist(card.id, checklist.id, trimmed);
    else setTitleDraft(checklist.name);
    setEditingTitle(false);
  };

  const commitItemName = (itemId: string) => {
    const trimmed = itemDraft.trim();
    if (trimmed && trimmed !== orderedItems.find((i) => i.id === itemId)?.name) {
      renameCheckItem(card.id, checklist.id, itemId, trimmed);
    }
    setEditingItemId(null);
  };

  const submit = () => {
    const name = text.trim();
    if (!name) {
      setComposing(false);
      setText("");
      return;
    }
    addCheckItem(card.id, checklist.id, name);
    setText("");
  };

  const handleItemDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = orderedItems.findIndex((i) => i.id === active.id);
    const to = orderedItems.findIndex((i) => i.id === over.id);
    if (from === -1 || to === -1) return;
    moveCheckItem(card.id, checklist.id, String(active.id), to);
  };

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-testid="checklist"
      className={cn("mb-4", isDragging && "opacity-60")}
    >
      {/* Cabeçalho do checklist (arrastável pela alça) */}
      <div className="mb-1 flex items-center gap-1.5">
        <button
          {...attributes}
          {...listeners}
          className="grid h-6 w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-trello-faint hover:bg-black/10"
          aria-label="Arrastar checklist"
          title="Arraste para reordenar checklists"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="grid h-6 w-6 shrink-0 place-items-center rounded text-trello-faint hover:bg-black/10"
          aria-label={collapsed ? "Expandir checklist" : "Recolher checklist"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <CheckSquare className="h-4 w-4 shrink-0 text-trello-faint" />
        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                setTitleDraft(checklist.name);
                setEditingTitle(false);
              }
            }}
            className="min-w-0 flex-1 rounded border border-trello-blue bg-white px-1.5 py-0.5 text-sm font-semibold text-trello-navy outline-none"
          />
        ) : (
          <h3
            className="min-w-0 flex-1 cursor-pointer truncate text-sm font-semibold text-trello-navy"
            onClick={() => {
              setTitleDraft(checklist.name);
              setEditingTitle(true);
            }}
            title="Clique para renomear"
          >
            {checklist.name}
          </h3>
        )}
        <button
          onClick={() => {
            setTitleDraft(checklist.name);
            setEditingTitle(true);
          }}
          className="grid h-6 w-6 shrink-0 place-items-center rounded text-trello-faint hover:bg-black/10"
          aria-label="Renomear checklist"
          title="Renomear checklist"
        >
          <Pencil className="h-3 w-3" />
        </button>
        <button
          onClick={() => deleteChecklist(card.id, checklist.id)}
          className="shrink-0 rounded-md bg-black/5 px-2 py-1 text-xs font-medium text-trello-muted hover:bg-black/10"
        >
          Excluir
        </button>
      </div>

      {!collapsed && (
        <>
          <div ref={progressRef} className="mb-1.5 flex items-center gap-2 pl-6">
            <span className="w-9 shrink-0 text-[11px] font-semibold text-trello-faint">
              {pct}%
            </span>
            <Progress value={pct} className="h-1.5" />
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleItemDragEnd}
          >
            <SortableContext
              items={orderedItems.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="flex flex-col gap-0.5 pl-6">
                {orderedItems.map((item) => (
                  <CheckItemRow
                    key={item.id}
                    item={item}
                    editing={editingItemId === item.id}
                    draft={itemDraft}
                    onDraftChange={setItemDraft}
                    onStartEdit={() => {
                      setEditingItemId(item.id);
                      setItemDraft(item.name);
                    }}
                    onCommit={() => commitItemName(item.id)}
                    onCancel={() => setEditingItemId(null)}
                    onToggle={() => {
                      // Confete quando este item completa 100% do checklist
                      // (origem: fim da barra de progresso).
                      const willComplete =
                        item.state === "incomplete" &&
                        done === orderedItems.length - 1;
                      toggleCheckItem(card.id, checklist.id, item.id);
                      if (willComplete) {
                        const bar = progressRef.current?.getBoundingClientRect();
                        burstConfetti(
                          bar
                            ? { x: bar.right, y: bar.top + bar.height / 2 }
                            : undefined,
                          100,
                        );
                      }
                    }}
                    onDelete={() => deleteCheckItem(card.id, checklist.id, item.id)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>

          {composing ? (
            <div className="mt-1 pl-6">
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onBlur={submit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                  if (e.key === "Escape") {
                    setComposing(false);
                    setText("");
                  }
                }}
                placeholder="Adicionar um item…"
                className="w-full rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-trello-blue/50"
              />
            </div>
          ) : (
            <button
              onClick={() => setComposing(true)}
              className="mt-1 flex items-center gap-1.5 rounded-md bg-black/5 py-1.5 pl-6 pr-2 text-sm text-trello-muted hover:bg-black/10"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar um item
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** Linha de item do checklist: arrastável, marcável, editável e excluível. */
function CheckItemRow({
  item,
  editing,
  draft,
  onDraftChange,
  onStartEdit,
  onCommit,
  onCancel,
  onToggle,
  onDelete,
}: {
  item: CheckItem;
  editing: boolean;
  draft: string;
  onDraftChange: (v: string) => void;
  onStartEdit: () => void;
  onCommit: () => void;
  onCancel: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, data: { type: "checkItem" } });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group flex items-start gap-2 rounded-md px-1 py-1 hover:bg-black/5",
        isDragging && "opacity-60",
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="mt-0.5 grid h-4 w-4 shrink-0 cursor-grab touch-none place-items-center rounded text-trello-faint hover:bg-black/10"
        aria-label="Arrastar item"
        title="Arraste para reordenar"
      >
        <GripVertical className="h-3 w-3" />
      </button>
      <button
        onClick={onToggle}
        className={cn(
          "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border-2 text-white",
          item.state === "complete"
            ? "border-[#519839] bg-[#519839]"
            : "border-black/30 bg-white hover:border-black/50",
        )}
        aria-label={item.state === "complete" ? "Desmarcar item" : "Concluir item"}
      >
        {item.state === "complete" && (
          <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor">
            <path d="M6.7 11.2 3.2 7.7l1.1-1.1 2.4 2.4 5-5 1.1 1.1-6.1 6.1z" />
          </svg>
        )}
      </button>
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onBlur={onCommit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") onCancel();
          }}
          className="min-w-0 flex-1 rounded border border-trello-blue bg-white px-1.5 py-0.5 text-sm outline-none"
        />
      ) : (
        <span
          onClick={onStartEdit}
          className={cn(
            "min-w-0 flex-1 cursor-pointer break-words text-sm leading-5",
            item.state === "complete"
              ? "text-trello-faint line-through"
              : "text-trello-navy",
          )}
          title="Clique para renomear"
        >
          {item.name}
        </span>
      )}
      <button
        onClick={onStartEdit}
        className="grid h-6 w-6 shrink-0 place-items-center rounded text-trello-faint opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100"
        aria-label="Renomear item"
        title="Renomear item"
      >
        <Pencil className="h-3 w-3" />
      </button>
      <button
        onClick={onDelete}
        className="grid h-6 w-6 shrink-0 place-items-center rounded text-trello-faint opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100"
        aria-label="Excluir item"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
