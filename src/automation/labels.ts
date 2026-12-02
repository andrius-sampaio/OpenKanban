import type { AutomationAction, AutomationTrigger, Board, Card, List } from "@/types/trello";

/** Descrição legível de um gatilho (para UI e logs). */
export function describeTrigger(
  trigger: AutomationTrigger,
  lists: List[],
): string {
  const name =
    trigger.idList !== "any"
      ? lists.find((l) => l.id === trigger.idList)?.name ?? "lista removida"
      : "qualquer lista";
  switch (trigger.type) {
    case "cardMovedToList":
      return `Quando um card for movido para "${name}"`;
    case "cardAddedToList":
      return `Quando um card for adicionado a "${name}"`;
    case "cardDueComplete":
      return `Quando um card for concluído em "${name}"`;
  }
}

/** Descrição legível de uma ação (para UI e logs). */
export function describeAction(action: AutomationAction, board: Board | null): string {
  switch (action.type) {
    case "setDueDate":
      return action.mode === "now"
        ? "definir prazo para hoje"
        : `definir prazo para +${action.days ?? 1} dia(s)`;
    case "markDueComplete":
      return "marcar conclusão do card";
    case "addLabel": {
      const label = board?.labels.find((l) => l.id === action.idLabel);
      return `adicionar a etiqueta "${label?.name ?? action.idLabel}"`;
    }
    case "removeLabel": {
      const label = board?.labels.find((l) => l.id === action.idLabel);
      return `remover a etiqueta "${label?.name ?? action.idLabel}"`;
    }
    case "moveCard":
      return "mover o card para outra lista";
    case "addChecklist":
      return `criar checklist "${action.name}"`;
    case "addComment":
      return "adicionar comentário";
  }
}

/** Título curto do card para logs. */
export function cardLabel(card: Card): string {
  return card.name.length > 48 ? `${card.name.slice(0, 48)}…` : card.name;
}
