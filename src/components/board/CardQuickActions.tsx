import { useState } from "react";
import { Pencil, CalendarDays, CheckSquare, Paperclip, Maximize2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { LabelPill } from "@/components/ui/badge";
import { useBoardStore } from "@/store/board-store";
import { toast, useUiStore } from "@/store/ui-store";
import { fromDateInput, toDateInput } from "@/lib/format";
import { AttachmentAdder } from "@/components/card/AttachmentAdder";
import { cn } from "@/lib/cn";
import type { Card } from "@/types/trello";

/**
 * Painel de atalhos rápidos do card (botão de lápis no canto superior direito).
 * Expõe, sem abrir o card completo, as ações mais usadas do "Adicionar ao card":
 * membros, etiquetas, prazo, checklist, anexo — além de "Abrir card".
 */
export function CardQuickActions({ card }: { card: Card }) {
  const board = useBoardStore((s) => s.board);
  const updateCard = useBoardStore((s) => s.updateCard);
  const toggleCardLabel = useBoardStore((s) => s.toggleCardLabel);
  const addChecklist = useBoardStore((s) => s.addChecklist);
  const openCard = useUiStore((s) => s.openCard);

  const [open, setOpen] = useState(false);
  const [checklistName, setChecklistName] = useState("");
  const [dueInput, setDueInput] = useState(toDateInput(card.due));

  if (!board) return null;

  const toggleMember = (memberId: string) => {
    updateCard(card.id, {
      idMembers: card.idMembers.includes(memberId)
        ? card.idMembers.filter((m) => m !== memberId)
        : [...card.idMembers, memberId],
    });
  };

  const submitChecklist = () => {
    if (!checklistName.trim()) return;
    addChecklist(card.id, checklistName);
    toast.success(`Checklist "${checklistName.trim()}" adicionado`);
    setChecklistName("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger asChild>
        <button
          aria-label="Atalhos do card"
          title="Atalhos rápidos"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className={cn(
            "absolute right-1 top-1 z-10 grid h-7 w-7 place-items-center rounded-md transition-opacity",
            "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
            "bg-white/90 text-trello-muted shadow-card hover:bg-white hover:text-trello-navy",
          )}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-72 p-2"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">Atalhos rápidos</p>

        {/* Membros */}
        <div className="flex flex-col gap-0.5">
          {board.members.map((m) => {
            const active = card.idMembers.includes(m.id);
            return (
              <button
                key={m.id}
                onClick={() => toggleMember(m.id)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-trello-list",
                  active && "bg-trello-blue/5",
                )}
              >
                <Avatar initials={m.initials} color={m.avatarColor} size="sm" />
                <span className="flex-1 truncate text-trello-navy">{m.fullName}</span>
                {active && <span className="text-xs font-bold text-trello-blue">✓</span>}
              </button>
            );
          })}
          {board.members.length === 0 && (
            <p className="px-2 py-1 text-xs text-trello-faint">Nenhum membro no quadro.</p>
          )}
        </div>

        <div className="my-1.5 border-t border-black/10" />

        {/* Etiquetas */}
        <div className="flex flex-wrap gap-1 px-2 py-1">
          {board.labels.map((label) => {
            const active = card.idLabels.includes(label.id);
            return (
              <button
                key={label.id}
                onClick={() => toggleCardLabel(card.id, label.id)}
                className={cn(
                  "rounded-[3px] text-xs font-bold leading-4",
                  active
                    ? "ring-2 ring-trello-blue ring-offset-1"
                    : "opacity-60 hover:opacity-100",
                )}
                title={`${label.name} — clique para ${active ? "remover" : "adicionar"}`}
              >
                <LabelPill name={label.name} color={label.color} />
              </button>
            );
          })}
          {board.labels.length === 0 && (
            <p className="text-xs text-trello-faint">Nenhuma etiqueta no quadro.</p>
          )}
        </div>

        <div className="my-1.5 border-t border-black/10" />

        {/* Prazo */}
        <div className="flex items-center gap-1.5 px-2 py-1">
          <CalendarDays className="h-4 w-4 shrink-0 text-trello-faint" />
          <input
            type="date"
            value={dueInput}
            onChange={(e) => setDueInput(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-black/10 bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-trello-blue/50"
            aria-label="Prazo do card"
          />
          <Button
            size="sm"
            disabled={!dueInput}
            onClick={() => {
              updateCard(card.id, { due: fromDateInput(dueInput), dueComplete: false });
              toast.success("Prazo atualizado");
            }}
          >
            Salvar
          </Button>
        </div>

        {/* Checklist */}
        <div className="flex items-center gap-1.5 px-2 py-1">
          <CheckSquare className="h-4 w-4 shrink-0 text-trello-faint" />
          <Input
            value={checklistName}
            onChange={(e) => setChecklistName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitChecklist()}
            placeholder="Novo checklist…"
            className="h-8 min-w-0 flex-1 text-sm"
          />
          <Button size="sm" onClick={submitChecklist} disabled={!checklistName.trim()}>
            Criar
          </Button>
        </div>

        {/* Anexo (link ou arquivo) */}
        <div className="flex items-center gap-1.5 px-2 py-1">
          <Paperclip className="h-4 w-4 shrink-0 text-trello-faint" />
          <AttachmentAdder card={card}>
            <button className="flex-1 rounded-md bg-black/5 px-2 py-1.5 text-left text-sm text-trello-navy hover:bg-black/10">
              Adicionar anexo…
            </button>
          </AttachmentAdder>
        </div>

        <div className="my-1.5 border-t border-black/10" />

        {/* Abrir card completo */}
        <button
          onClick={() => {
            setOpen(false);
            openCard(card.id);
          }}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-trello-navy hover:bg-trello-list"
        >
          <Maximize2 className="h-4 w-4 text-trello-faint" />
          Abrir card completo
        </button>
      </PopoverContent>
    </Popover>
  );
}
