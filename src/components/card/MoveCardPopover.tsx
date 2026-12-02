import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import { sortByPos } from "@/lib/position";
import { burstConfettiOnCard } from "@/lib/confetti";
import type { Card } from "@/types/trello";

/** Popover de mover card entre listas. */
export function MoveCardPopover({ card, children }: { card: Card; children: ReactNode }) {
  const lists = useBoardStore((s) => s.lists);
  const moveCard = useBoardStore((s) => s.moveCard);
  const moveCardToEnd = useBoardStore((s) => s.moveCardToEnd);
  const [open, setOpen] = useState(false);
  const [listId, setListId] = useState(card.idList);
  const [position, setPosition] = useState<"top" | "bottom">("bottom");

  const move = () => {
    if (position === "top") {
      moveCard(card.id, listId, 0);
    } else {
      moveCardToEnd(card.id, listId);
    }
    // Confete se o destino for a coluna de concluído.
    const open = sortByPos(lists.filter((l) => !l.closed));
    if (open[open.length - 1]?.id === listId) {
      burstConfettiOnCard(card.id);
    }
    toast.success("Card movido");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold text-trello-faint">
          <ArrowRight className="h-3.5 w-3.5" />
          Mover card
        </p>
        <div className="flex flex-col gap-2 p-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-trello-muted">Selecionar lista</label>
            <Select value={listId} onChange={(e) => setListId(e.target.value)}>
              {lists
                .filter((l) => !l.closed)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-trello-muted">Posição</label>
            <Select value={position} onChange={(e) => setPosition(e.target.value as "top" | "bottom")}>
              <option value="top">Topo da lista</option>
              <option value="bottom">Fim da lista</option>
            </Select>
          </div>
          <Button size="sm" onClick={move}>
            Mover
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
