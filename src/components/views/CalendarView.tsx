import { useCallback, useMemo } from "react";
import { Calendar, dateFnsLocalizer, type Event as RbcEvent } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { useVisibleCards } from "@/hooks/useVisibleCards";
import { LABEL_COLORS } from "@/components/ui/badge";
import type { Card } from "@/types/trello";
import "react-big-calendar/lib/css/react-big-calendar.css";

const locales = { "pt-BR": ptBR };
const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales });

const MESSAGES = {
  today: "Hoje",
  previous: "Anterior",
  next: "Próximo",
  month: "Mês",
  week: "Semana",
  day: "Dia",
  agenda: "Agenda",
  date: "Data",
  time: "Hora",
  event: "Evento",
  noEventsInRange: "Nenhum card com prazo neste período.",
  allDay: "Dia inteiro",
  work_week: "Semana útil",
  showMore: (total: number) => `+${total} mais`,
};

interface CalEvent extends RbcEvent {
  card: Card;
}

function CalEventComponent({ event }: { event: CalEvent }) {
  const card = event.card;
  const color = card.idLabels[0]
    ? LABEL_COLORS[
        (useBoardStore.getState().board?.labels.find((l) => l.id === card.idLabels[0])
          ?.color as keyof typeof LABEL_COLORS) ?? "blue"
      ]
    : "#0079BF";
  return (
    <div
      title={card.name}
      className="flex items-center gap-1 overflow-hidden rounded-md px-1.5 py-0.5 text-xs font-medium leading-4"
      style={{
        backgroundColor: "white",
        color: "#172B4D",
        boxShadow: "0 1px 1px rgba(9,30,66,.25)",
        borderLeft: `3px solid ${color}`,
      }}
    >
      <span className="truncate">{card.name}</span>
    </div>
  );
}

/**
 * Visualização de calendário — lê os `due`/`start` dos cards.
 * Evidência (REA): views do Trello são rotas SPA que reutilizam os dados do
 * board (`/calendar-view/{year}/{month}/{day}`), sem chamada de API separada.
 */
export function CalendarView() {
  const openCard = useUiStore((s) => s.openCard);
  const visibleCards = useVisibleCards();

  const events = useMemo<CalEvent[]>(() => {
    return visibleCards
      .filter((c) => c.due || c.start)
      .map((card) => {
        const start = card.start ? new Date(card.start) : new Date(card.due!);
        const end = card.due ? new Date(card.due) : new Date(card.start!);
        return {
          title: card.name,
          start,
          end,
          allDay: true,
          card,
          resource: card.idList,
        };
      });
  }, [visibleCards]);

  const handleSelect = useCallback(
    (event: unknown) => {
      const e = event as CalEvent;
      openCard(e.card.id);
    },
    [openCard],
  );

  return (
    <div className="h-full p-3">
      <div className="h-full overflow-hidden rounded-xl bg-white p-3 shadow-list">
        <Calendar<CalEvent>
          localizer={localizer}
          events={events}
          defaultView="month"
          views={["month", "week", "day", "agenda"]}
          messages={MESSAGES}
          culture="pt-BR"
          startAccessor="start"
          endAccessor="end"
          allDayAccessor="allDay"
          components={{ event: CalEventComponent as never }}
          onSelectEvent={handleSelect}
          popup
        />
      </div>
    </div>
  );
}
