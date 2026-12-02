import { useState, type ReactNode } from "react";
import { CalendarDays, CheckCircle2, Trash2, Bell, Play } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import { fromDateInput, toDateInput, toDateTimeInput, fromDateTimeInput } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Card } from "@/types/trello";

/** Popover de datas: início, prazo de entrega, conclusão e lembrete. */
export function DueDatePopover({ card, children }: { card: Card; children: ReactNode }) {
  const updateCard = useBoardStore((s) => s.updateCard);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(toDateInput(card.due));
  const [start, setStart] = useState(toDateInput(card.start));
  const [reminder, setReminder] = useState(toDateTimeInput(card.reminderAt));

  const save = () => {
    if (!date) return;
    // Nova data de entrega desmarca "concluído" (comportamento do Trello).
    updateCard(card.id, {
      due: fromDateInput(date),
      dueComplete: false,
      start: start ? fromDateInput(start, false) : null,
    });
    setOpen(false);
  };

  const remove = () => {
    updateCard(card.id, { due: null, dueComplete: false });
    setOpen(false);
  };

  const removeStart = () => {
    updateCard(card.id, { start: null });
    setStart("");
  };

  const saveReminder = async () => {
    if (!reminder) return;
    // Pede permissão de notificação antes de agendar o lembrete.
    if ("Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission();
    }
    if ("Notification" in window && Notification.permission !== "granted") {
      toast.error("Permita notificações do navegador para receber o lembrete.");
      return;
    }
    updateCard(card.id, {
      reminderAt: fromDateTimeInput(reminder),
      reminderFired: false,
    });
    toast.success("Lembrete agendado");
    setOpen(false);
  };

  const removeReminder = () => {
    updateCard(card.id, { reminderAt: undefined, reminderFired: false });
    setReminder("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold text-trello-faint">
          <CalendarDays className="h-3.5 w-3.5" />
          Datas
        </p>
        <div className="flex flex-col gap-2 p-2">
          <label className="text-xs font-semibold text-trello-muted">Data de início</label>
          <div className="flex gap-1.5">
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-black/10 bg-white px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-trello-blue/50"
            />
            {card.start && (
              <button
                onClick={removeStart}
                className="shrink-0 rounded-md px-2 text-trello-faint hover:bg-black/10"
                title="Remover data de início"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <label className="text-xs font-semibold text-trello-muted">Data de entrega</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-trello-blue/50"
          />

          <label className="flex items-center gap-1.5 text-xs font-semibold text-trello-muted">
            <Bell className="h-3.5 w-3.5" />
            Lembrete
          </label>
          {card.reminderAt ? (
            <div className="flex items-center gap-1.5 rounded-md bg-black/5 px-2 py-1.5 text-xs text-trello-navy">
              <Play className="h-3.5 w-3.5 text-trello-faint" />
              <span className="flex-1">
                {new Date(card.reminderAt).toLocaleString("pt-BR", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {card.reminderFired ? " (disparado)" : ""}
              </span>
              <button
                onClick={removeReminder}
                className="shrink-0 rounded px-1 text-trello-faint hover:bg-black/10"
                title="Remover lembrete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex gap-1.5">
              <input
                type="datetime-local"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                className="min-w-0 flex-1 rounded-md border border-black/10 bg-white px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-trello-blue/50"
              />
              <Button size="sm" onClick={saveReminder} disabled={!reminder}>
                Agendar
              </Button>
            </div>
          )}

          <button
            onClick={() => {
              const next = !card.dueComplete;
              updateCard(card.id, { dueComplete: next });
              setOpen(false);
            }}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
              card.dueComplete ? "bg-green-100 text-green-700" : "bg-black/5 text-trello-navy hover:bg-black/10",
            )}
          >
            <CheckCircle2 className={cn("h-4 w-4", card.dueComplete ? "text-green-600" : "text-trello-faint")} />
            {card.dueComplete ? "Marcado como concluído" : "Marcar como concluído"}
          </button>
          <Button size="sm" onClick={save} disabled={!date}>
            Salvar
          </Button>
          {card.due && (
            <Button size="sm" variant="ghost" onClick={remove} className="text-red-600">
              <Trash2 className="h-3.5 w-3.5" />
              Remover prazo
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
