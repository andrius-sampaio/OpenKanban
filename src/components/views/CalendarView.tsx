import { useCallback, useMemo } from "react";
import { Calendar, dateFnsLocalizer, type Event as RbcEvent } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQueries } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore, toast } from "@/store/ui-store";
import { useVisibleCards } from "@/hooks/useVisibleCards";
import { LABEL_COLORS } from "@/components/ui/badge";
import { fetchCalendarEvents } from "@/lib/api";
import type { Card, Member } from "@/types/trello";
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
  noEventsInRange: "Nenhum evento neste período.",
  allDay: "Dia inteiro",
  work_week: "Semana útil",
  showMore: (total: number) => `+${total} mais`,
};

interface CalEvent extends RbcEvent {
  card?: Card; // evento de card do quadro
  member?: Member; // evento externo de agenda (Google Agenda via iCal)
}

function CalEventComponent({ event }: { event: CalEvent }) {
  // Evento externo de agenda (Google Agenda)
  if (event.member && !event.card) {
    const m = event.member;
    return (
      <div
        title={`${event.title} — agenda de ${m.fullName}`}
        className="flex items-center gap-1 overflow-hidden rounded-md px-1.5 py-0.5 text-xs font-medium leading-4"
        style={{
          backgroundColor: "#F7F8F9",
          color: "#44546F",
          boxShadow: "0 1px 1px rgba(9,30,66,.18)",
          borderLeft: `3px solid ${m.avatarColor}`,
          borderStyle: "dashed",
        }}
      >
        <CalendarDays className="h-3 w-3 shrink-0" aria-hidden />
        <span className="truncate">{event.title}</span>
      </div>
    );
  }

  // Evento de card do quadro
  const card = event.card!;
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
 * Visualização de calendário — cards (`due`/`start`) + **Google Agenda** dos
 * membros (iCal público sincronizado por membro, no menu → Membros).
 *
 * Evidência (REA): views do Trello são rotas SPA que reutilizam os dados do
 * board (`/calendar-view/{year}/{month}/{day}`); a integração com o Google
 * Agenda no Trello requer OAuth — aqui oferecemos o modo iCal público, sem
 * credenciais armazenadas.
 */
export function CalendarView() {
  const openCard = useUiStore((s) => s.openCard);
  const visibleCards = useVisibleCards();
  const board = useBoardStore((s) => s.board);

  const membersWithCalendar = useMemo(
    () => (board?.members ?? []).filter((m) => m.calendarUrl),
    [board?.members],
  );

  const calendarQueries = useQueries({
    queries: membersWithCalendar.map((m) => ({
      queryKey: ["calendar-ics", m.calendarUrl],
      queryFn: () => fetchCalendarEvents(m.calendarUrl!),
      staleTime: 10 * 60 * 1000,
      retry: 1,
    })),
  });

  // Eventos de cards
  const cardEvents = useMemo<CalEvent[]>(() => {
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

  // Eventos externos (Google Agenda)
  const externalEvents = useMemo<CalEvent[]>(() => {
    const out: CalEvent[] = [];
    membersWithCalendar.forEach((m, i) => {
      const data = calendarQueries[i]?.data ?? [];
      for (const e of data) {
        out.push({
          title: e.summary,
          start: new Date(e.start),
          end: new Date(e.end),
          allDay: e.allDay,
          member: m,
        });
      }
    });
    return out;
  }, [membersWithCalendar, calendarQueries]);

  const events = useMemo(() => [...cardEvents, ...externalEvents], [cardEvents, externalEvents]);

  // Membros cujas agendas falharam ao carregar
  const failedMembers = membersWithCalendar.filter((_, i) => calendarQueries[i]?.isError);

  const handleSelect = useCallback(
    (event: unknown) => {
      const e = event as CalEvent;
      if (e.card) {
        openCard(e.card.id);
        return;
      }
      if (e.member) {
        toast.info(`"${e.title}" — evento do Google Agenda de ${e.member.fullName}`);
      }
    },
    [openCard],
  );

  return (
    <div className="h-full p-3">
      <div className="h-full overflow-hidden rounded-xl bg-white p-3 shadow-list">
        {failedMembers.length > 0 && (
          <div className="mb-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
            ⚠️ Não foi possível carregar a agenda de{" "}
            {failedMembers.map((m) => m.fullName).join(", ")} — verifique o link iCal no menu do
            quadro → Membros.
          </div>
        )}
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
