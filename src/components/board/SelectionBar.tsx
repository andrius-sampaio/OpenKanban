import { useEffect, useState } from "react";
import { Trash2, X, MoveRight } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore, toast } from "@/store/ui-store";
import { sortByPos } from "@/lib/position";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/cn";

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
}

export function SelectionBar() {
  const selected = useUiStore((s) => s.selectedCardIds);
  const clearSelection = useUiStore((s) => s.clearCardSelection);
  const lists = useBoardStore((s) => s.lists);
  const moveCards = useBoardStore((s) => s.moveCards);
  const archiveCards = useBoardStore((s) => s.archiveCards);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dest, setDest] = useState("");

  const openLists = sortByPos(lists.filter((l) => !l.closed));
  const count = selected.length;

  useEffect(() => {
    if (count === 0) setConfirmOpen(false);
  }, [count]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (count === 0 || confirmOpen) return;
      if (isTypingTarget(e.target)) return;
      if (e.key === "Escape") {
        e.preventDefault();
        clearSelection();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setConfirmOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [count, confirmOpen, clearSelection]);

  if (count === 0) return null;

  const onMove = (listId: string) => {
    if (!listId) return;
    moveCards(selected, listId);
    clearSelection();
    setDest("");
    toast.success(`${count} card(s) movido(s)`);
  };

  const onDelete = () => {
    archiveCards(selected);
    clearSelection();
    setConfirmOpen(false);
    toast.info(`${count} card(s) excluído(s). Você tem 30 dias para restaurar no Menu.`);
  };

  return (
    <>
      <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/20 bg-trello-navy/95 px-3 py-2 text-white shadow-2xl backdrop-blur">
        <span className="whitespace-nowrap text-sm font-semibold">
          {count} selecionado{count > 1 ? "s" : ""}
        </span>

        <span className="mx-1 h-6 w-px bg-white/20" />

        <label className="flex items-center gap-1.5 text-xs">
          <MoveRight className="h-4 w-4 opacity-80" />
          <select
            value={dest}
            onChange={(e) => onMove(e.target.value)}
            className="rounded-md border border-white/20 bg-white/10 px-2 py-1 text-xs text-white outline-none [&>option]:text-trello-navy"
            aria-label="Mover cards selecionados para"
          >
            <option value="">Mover para…</option>
            {openLists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>

        <button
          onClick={() => setConfirmOpen(true)}
          className="flex items-center gap-1.5 rounded-md bg-red-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
          title="Excluir selecionados (Delete)"
        >
          <Trash2 className="h-4 w-4" />
          Excluir
        </button>

        <button
          onClick={() => clearSelection()}
          className="rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
          title="Limpar seleção (Esc)"
          aria-label="Limpar seleção"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md gap-4 rounded-xl p-5">
          <DialogHeader>
            <DialogTitle>Excluir {count} card{count > 1 ? "s" : ""}?</DialogTitle>
            <DialogDescription>
              Tem certeza que quer excluir? Você tem <strong>30 dias para reverter</strong>.
              Os cards vão para “Cards arquivados” no menu.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2">
            <button
              onClick={() => setConfirmOpen(false)}
              className="rounded-md border border-black/10 bg-white px-3 py-2 text-sm font-medium text-trello-navy hover:bg-black/5"
            >
              Não
            </button>
            <button
              onClick={onDelete}
              className={cn("rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700")}
            >
              Sim, excluir
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
