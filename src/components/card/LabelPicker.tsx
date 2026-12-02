import { useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBoardStore } from "@/store/board-store";
import { LABEL_COLORS } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { Card, LabelColor } from "@/types/trello";

const COLORS = Object.keys(LABEL_COLORS) as LabelColor[];

/** Seletor de etiquetas: alternar, criar, editar e excluir. */
export function LabelPicker({ card, children }: { card: Card; children: ReactNode }) {
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const toggleCardLabel = useBoardStore((s) => s.toggleCardLabel);
  const addLabel = useBoardStore((s) => s.addLabel);
  const updateLabel = useBoardStore((s) => s.updateLabel);
  const deleteLabel = useBoardStore((s) => s.deleteLabel);

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<LabelColor>("green");
  const [editingId, setEditingId] = useState<string | null>(null);

  const create = () => {
    if (!newName.trim()) return;
    addLabel(newName, newColor);
    setNewName("");
    setCreating(false);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">Etiquetas</p>

        <div className="flex flex-col gap-0.5">
          {labels.map((label) => {
            const checked = card.idLabels.includes(label.id);
            return (
              <div key={label.id} className="group flex items-center gap-2 rounded-md px-2 py-1 hover:bg-trello-list">
                <button
                  onClick={() => toggleCardLabel(card.id, label.id)}
                  className="grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border-2 border-white text-white ring-1 ring-black/20"
                  style={{ backgroundColor: checked ? "#0079BF" : "#FFFFFF" }}
                >
                  {checked && <span className="text-[10px] font-bold">✓</span>}
                </button>
                {editingId === label.id ? (
                  <input
                    autoFocus
                    defaultValue={label.name}
                    onBlur={(e) => {
                      updateLabel(label.id, { name: e.target.value });
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                    className="h-7 flex-1 rounded border border-trello-blue px-1.5 text-sm outline-none"
                  />
                ) : (
                  <span
                    className="h-3.5 flex-1 rounded-full"
                    style={{ backgroundColor: LABEL_COLORS[label.color] }}
                  >
                    <span className="sr-only">{label.name}</span>
                  </span>
                )}
                <span className="w-24 truncate text-xs text-trello-muted">{label.name}</span>
                <button
                  onClick={() => setEditingId(label.id)}
                  className="grid h-6 w-6 place-items-center rounded text-trello-faint opacity-0 hover:bg-black/10 group-hover:opacity-100"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  onClick={() => deleteLabel(label.id)}
                  className="grid h-6 w-6 place-items-center rounded text-trello-faint opacity-0 hover:bg-black/10 group-hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {creating ? (
          <div className="mt-1.5 flex flex-col gap-1.5 border-t border-black/10 p-2">
            <Input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
              placeholder="Nome da etiqueta…"
              className="h-8 text-sm"
            />
            <div className="flex flex-wrap gap-1">
              {COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setNewColor(color)}
                  className={cn(
                    "h-6 w-6 rounded-md transition-transform hover:scale-110",
                    newColor === color && "ring-2 ring-trello-blue ring-offset-1",
                  )}
                  style={{ backgroundColor: LABEL_COLORS[color] }}
                  aria-label={color}
                />
              ))}
            </div>
            <Button size="sm" onClick={create}>
              Criar etiqueta
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setCreating(true)}
            className="mt-1.5 flex w-full items-center gap-1.5 border-t border-black/10 px-2 py-2 text-sm text-trello-muted hover:bg-trello-list"
          >
            <Plus className="h-3.5 w-3.5" />
            Criar uma nova etiqueta
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
