import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import type { ID } from "@/types/trello";

/** Composer de card no fim da lista (UX do Trello: "Adicionar um card"). */
export function CardComposer({ listId }: { listId: ID }) {
  const createCard = useBoardStore((s) => s.createCard);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setText("");
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const submit = () => {
    const name = text.trim();
    if (!name) {
      setOpen(false);
      setText("");
      return;
    }
    const card = createCard(listId, name);
    toast.success(`Card "${card.name}" criado`);
    setText("");
    inputRef.current?.focus();
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-trello-faint transition-colors hover:bg-black/10 hover:text-trello-navy"
      >
        <Plus className="h-4 w-4" />
        <span>Adicionar um card</span>
      </button>
    );
  }

  return (
    <div ref={containerRef}>
      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
          if (e.key === "Escape") {
            setOpen(false);
            setText("");
          }
        }}
        placeholder="Insira um título para este card…"
        rows={2}
        className="w-full resize-none rounded-lg border-none bg-white px-2.5 py-2 text-sm text-trello-navy shadow-card outline-none placeholder:text-trello-faint focus:ring-2 focus:ring-trello-blue/60"
      />
      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          onClick={submit}
          className="rounded-md bg-trello-blue px-3 py-1.5 text-sm font-medium text-white hover:bg-trello-blueHover"
        >
          Adicionar card
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setText("");
          }}
          className="grid h-8 w-8 place-items-center rounded-md text-trello-muted hover:bg-black/10"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
