import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";

/** Composer de lista (fim do board). */
export function ListComposer() {
  const addList = useBoardStore((s) => s.addList);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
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
      return;
    }
    addList(name);
    toast.success(`Lista "${name}" criada`);
    setText("");
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-[272px] shrink-0 items-center gap-1.5 rounded-xl bg-white/20 px-3 py-2.5 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/30"
      >
        <Plus className="h-4 w-4" />
        <span>Adicionar uma lista</span>
      </button>
    );
  }

  return (
    <div ref={containerRef} className="w-[272px] shrink-0 rounded-xl bg-trello-list p-2 shadow-list">
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") {
            setOpen(false);
            setText("");
          }
        }}
        placeholder="Insira o título da lista…"
        className="w-full rounded-md border-2 border-trello-blue bg-white px-2.5 py-1.5 text-sm text-trello-navy outline-none placeholder:text-trello-faint"
      />
      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          onClick={submit}
          className="rounded-md bg-trello-blue px-3 py-1.5 text-sm font-medium text-white hover:bg-trello-blueHover"
        >
          Adicionar lista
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
