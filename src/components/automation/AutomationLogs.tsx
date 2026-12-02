import { History } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { formatRelative } from "@/lib/format";

/** Histórico de execuções das automações. */
export function AutomationLogs() {
  const logs = useBoardStore((s) => s.board?.automationLogs ?? []);
  if (logs.length === 0) {
    return <p className="mt-1 text-xs text-trello-faint">Nenhuma execução registrada ainda.</p>;
  }
  return (
    <ul className="mt-2 flex max-h-48 flex-col gap-1.5 overflow-y-auto">
      {logs.map((log) => (
        <li key={log.id} className="rounded-md bg-white/70 p-2 text-xs shadow-sm">
          <p className="flex items-center gap-1 font-semibold text-trello-navy">
            <History className="h-3 w-3 text-trello-faint" />
            {log.ruleName}
          </p>
          <p className="mt-0.5 text-trello-muted">
            Card: {log.cardName} · {formatRelative(log.at)}
          </p>
          <ul className="mt-0.5 text-trello-faint">
            {log.actions.map((a, i) => (
              <li key={i}>→ {a}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
