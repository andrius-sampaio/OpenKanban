import { forwardRef, useState, type ReactNode } from "react";
import {
  UserPlus,
  Tag,
  CheckSquare,
  CalendarDays,
  Paperclip,
  Image,
  ArrowRight,
  Copy,
  Archive,
  AlertTriangle,
  Link2,
  X,
} from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { toast, useUiStore } from "@/store/ui-store";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DueDatePopover } from "./DueDatePopover";
import { LabelPicker } from "./LabelPicker";
import { MoveCardPopover } from "./MoveCardPopover";
import { CoverPickerPopover } from "./CoverPickerPopover";
import { AttachmentAdder } from "./AttachmentAdder";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import type { Card } from "@/types/trello";

const SideButton = forwardRef<HTMLButtonElement, {
  icon: ReactNode;
  label: string;
  onClick?: () => void;
  title?: string;
}>(function SideButton({ icon, label, onClick, title }, ref) {
  return (
    <button
      ref={ref}
      onClick={onClick}
      title={title ?? label}
      className="flex w-full items-center gap-1.5 rounded-md bg-black/5 px-2 py-1.5 text-left text-[13px] font-medium text-trello-navy hover:bg-black/10"
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
});

/** Painel lateral do card back ("Adicionar ao card" + "Ações"). */
export function CardSidebar({ card }: { card: Card }) {
  const board = useBoardStore((s) => s.board);
  const duplicateCard = useBoardStore((s) => s.duplicateCard);
  const archiveCard = useBoardStore((s) => s.archiveCard);
  const updateCard = useBoardStore((s) => s.updateCard);
  const openCard = useUiStore((s) => s.openCard);

  if (!board) return null;

  const toggleMember = (memberId: string) => {
    updateCard(card.id, {
      idMembers: card.idMembers.includes(memberId)
        ? card.idMembers.filter((m) => m !== memberId)
        : [...card.idMembers, memberId],
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <section>
        <h4 className="mb-1.5 text-xs font-semibold text-trello-faint">Adicionar ao card</h4>
        <div className="flex flex-col gap-1">
          {/* Membros (simulado) */}
          <Popover>
            <PopoverTrigger asChild>
              <div>
                <SideButton icon={<UserPlus className="h-4 w-4 text-trello-faint" />} label="Membros" />
              </div>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64">
              <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">Membros do quadro</p>
              {board.members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => toggleMember(m.id)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-trello-list"
                >
                  <Avatar initials={m.initials} color={m.avatarColor} size="sm" />
                  <span className="flex-1 text-trello-navy">{m.fullName}</span>
                  <span
                    className={cn(
                      "grid h-4 w-4 place-items-center rounded-[3px] border-2 border-white text-white ring-1 ring-black/20",
                      card.idMembers.includes(m.id) ? "bg-trello-blue" : "bg-white",
                    )}
                  >
                    {card.idMembers.includes(m.id) && <span className="text-[10px] font-bold">✓</span>}
                  </span>
                </button>
              ))}
            </PopoverContent>
          </Popover>

          {/* Etiquetas */}
          <LabelPicker card={card}>
            <SideButton icon={<Tag className="h-4 w-4 text-trello-faint" />} label="Etiquetas" />
          </LabelPicker>

          {/* Checklist */}
          <QuickChecklistPopover card={card} />

          {/* Datas */}
          <DueDatePopover card={card}>
            <SideButton icon={<CalendarDays className="h-4 w-4 text-trello-faint" />} label="Datas" />
          </DueDatePopover>

          {/* Anexo */}
          <AttachmentAdder card={card}>
            <SideButton icon={<Paperclip className="h-4 w-4 text-trello-faint" />} label="Anexo" />
          </AttachmentAdder>

          {/* Capa */}
          <CoverPickerPopover card={card}>
            <SideButton icon={<Image className="h-4 w-4 text-trello-faint" />} label="Capa" />
          </CoverPickerPopover>
        </div>
      </section>

      <section>
        <h4 className="mb-1.5 text-xs font-semibold text-trello-faint">Fluxo</h4>
        <div className="flex flex-col gap-1">
          <SideButton
            icon={<AlertTriangle className={cn("h-4 w-4", card.critical ? "text-red-500" : "text-trello-faint")} />}
            label={card.critical ? "Crítico (marcado)" : "Marcar como crítico"}
            onClick={() => {
              useBoardStore.getState().setCardCritical(card.id, !card.critical);
              toast.info(card.critical ? "Card removido de crítico" : "Card marcado como crítico");
            }}
          />
          <FlowLinkPopover card={card} type="prev" />
          <FlowLinkPopover card={card} type="next" />
        </div>
        {(card.links?.length ?? 0) > 0 && (
          <div className="mt-2 flex flex-col gap-1">
            {(card.links ?? []).map((link) => {
              const target = useBoardStore.getState().cards.find((c) => c.id === link.toCardId);
              if (!target) return null;
              const label = link.type === "prev" ? "Anterior" : "Próximo";
              return (
                <div key={link.id} className="flex items-center gap-1 rounded-md bg-black/5 px-2 py-1 text-[11px] text-trello-navy">
                  <Link2 className="h-3 w-3 text-trello-faint" />
                  <span className="min-w-0 flex-1 truncate">{label}: {target.name}</span>
                  <button onClick={() => useBoardStore.getState().removeCardLink(card.id, link.id)} className="rounded p-0.5 hover:bg-black/10" title="Remover link">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h4 className="mb-1.5 text-xs font-semibold text-trello-faint">Ações</h4>
        <div className="flex flex-col gap-1">
          <MoveCardPopover card={card}>
            <SideButton icon={<ArrowRight className="h-4 w-4 text-trello-faint" />} label="Mover" />
          </MoveCardPopover>
          <SideButton
            icon={<Copy className="h-4 w-4 text-trello-faint" />}
            label="Copiar"
            onClick={() => {
              duplicateCard(card.id);
              toast.success("Card copiado");
            }}
          />
          <SideButton
            icon={<Archive className="h-4 w-4 text-trello-faint" />}
            label="Arquivar"
            onClick={() => {
              archiveCard(card.id);
              openCard(null);
              toast.info(`Card "${card.name}" arquivado`);
            }}
          />
        </div>
      </section>
    </div>
  );
}

function QuickChecklistPopover({ card }: { card: Card }) {
  const addChecklist = useBoardStore((s) => s.addChecklist);
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);

  const submit = () => {
    if (name.trim()) {
      addChecklist(card.id, name);
      toast.success(`Checklist "${name.trim()}" adicionado`);
      setName("");
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div>
          <SideButton icon={<CheckSquare className="h-4 w-4 text-trello-faint" />} label="Checklist" />
        </div>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">Adicionar checklist</p>
        <div className="flex flex-col gap-1.5 p-2">
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Título do checklist…"
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <Button size="sm" onClick={submit}>
            Adicionar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FlowLinkPopover({ card, type }: { card: Card; type: "next" | "prev" }) {
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const addCardLink = useBoardStore((s) => s.addCardLink);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const listById = new Map(lists.map((l) => [l.id, l.name]));
  const options = cards
    .filter((c) => !c.closed && c.id !== card.id && c.name.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 20);

  const label = type === "prev" ? "Vincular card anterior" : "Vincular próximo card";
  const title = type === "prev" ? "Escolha o card anterior" : "Escolha o próximo card";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div>
          <SideButton icon={<Link2 className="h-4 w-4 text-trello-faint" />} label={label} />
        </div>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">{title}</p>
        <div className="p-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar card..." className="h-8 text-sm" />
        </div>
        <div className="max-h-56 overflow-auto p-1">
          {options.map((c) => (
            <button key={c.id} onClick={() => { addCardLink(card.id, c.id, type); setOpen(false); setQ(""); toast.success(type === "prev" ? "Card anterior vinculado" : "Próximo card vinculado"); }} className="flex w-full flex-col rounded-md px-2 py-1.5 text-left hover:bg-trello-list">
              <span className="truncate text-sm text-trello-navy">{c.name}</span>
              <span className="text-[11px] text-trello-faint">{listById.get(c.idList) ?? "—"}</span>
            </button>
          ))}
          {options.length === 0 && <p className="px-2 py-3 text-xs text-trello-faint">Nenhum card encontrado.</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
