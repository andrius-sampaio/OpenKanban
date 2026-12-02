/**
 * Motor de automação (simulação do Butler).
 *
 * Evidência REA: no Trello as regras Butler vivem no servidor (tipos GraphQL
 * `automationsUsage`, `automationLogs`, rotas `/b/{short}/.../butler`) e são
 * avaliadas por um serviço externo quando eventos ocorrem. Aqui reproduzimos a
 * semântica localmente: um listener no store do board detecta transições
 * (card movido/adicionado/concluído) e dispara as regras habilitadas —
 * o equivalente a um "event bus interno" do cliente.
 */
import { useBoardStore, type BoardState } from "@/store/board-store";
import { addDaysISO, endOfDay } from "@/lib/format";
import { describeAction, cardLabel } from "./labels";
import type { AutomationAction, AutomationRule, Board, Card } from "@/types/trello";

interface EngineState {
  prevCards: Map<string, Card>;
  applying: boolean;
}

export function createAutomationEngine() {
  const state: EngineState = {
    prevCards: snapshotCards(),
    applying: false,
  };

  function snapshotCards(): Map<string, Card> {
    return new Map(useBoardStore.getState().cards.map((c) => [c.id, c]));
  }

  return useBoardStore.subscribe((next, _prev) => {
    if (state.applying || !next.board) {
      // Mantém o snapshot atualizado mesmo quando o engine aplica ações
      state.prevCards = snapshotFrom(next);
      return;
    }
    const events = diff(state.prevCards, snapshotFrom(next));
    state.prevCards = snapshotFrom(next);
    if (events.moved.length === 0 && events.added.length === 0 && events.completed.length === 0) {
      return;
    }
    runRules(next.board, events, state);
  });
}

function snapshotFrom(s: { cards: Card[] }): Map<string, Card> {
  return new Map(s.cards.map((c) => [c.id, c]));
}

interface Events {
  moved: Card[];
  added: Card[];
  completed: Card[];
}

function diff(prev: Map<string, Card>, next: Map<string, Card>): Events {
  const moved: Card[] = [];
  const added: Card[] = [];
  const completed: Card[] = [];
  for (const [id, card] of next) {
    const before = prev.get(id);
    if (!before) {
      added.push(card);
      continue;
    }
    if (before.idList !== card.idList && !card.closed) moved.push(card);
    if (!before.dueComplete && card.dueComplete) completed.push(card);
  }
  return { moved, added, completed };
}

function runRules(
  board: Board,
  events: Events,
  engine: EngineState,
) {
  const store = useBoardStore.getState();
  const enabled = board.automations.filter((r) => r.enabled);
  if (enabled.length === 0) return;

  const fired: Array<{ rule: AutomationRule; cards: Card[] }> = [];

  for (const rule of enabled) {
    const matched: Card[] = [];
    switch (rule.trigger.type) {
      case "cardMovedToList":
        for (const card of events.moved) {
          if (rule.trigger.idList === "any" || card.idList === rule.trigger.idList) {
            matched.push(card);
          }
        }
        break;
      case "cardAddedToList":
        for (const card of events.added) {
          if (rule.trigger.idList === "any" || card.idList === rule.trigger.idList) {
            matched.push(card);
          }
        }
        break;
      case "cardDueComplete":
        for (const card of events.completed) {
          if (rule.trigger.idList === "any" || card.idList === rule.trigger.idList) {
            matched.push(card);
          }
        }
        break;
    }
    if (matched.length > 0) fired.push({ rule, cards: matched });
  }

  if (fired.length === 0) return;

  engine.applying = true;
  try {
    for (const { rule, cards } of fired) {
      for (const card of cards) {
        const labels = applyActions(store, board, card, rule.actions);
        store.appendLog({
          ruleId: rule.id,
          ruleName: rule.name,
          cardName: cardLabel(card),
          at: new Date().toISOString(),
          actions: labels,
        });
        store.updateRule(rule.id, {
          runCount: rule.runCount + 1,
          lastRunAt: new Date().toISOString(),
        });
      }
    }
  } finally {
    engine.applying = false;
  }
}

function applyActions(
  store: BoardState,
  board: Board,
  card: Card,
  actions: AutomationAction[],
): string[] {
  const applied: string[] = [];
  // Lê o estado atualizado do card antes de cada ação (ações anteriores podem
  // ter alterado campos como `due`).
  const freshCard = (): Card =>
    useBoardStore.getState().cards.find((c) => c.id === card.id) ?? card;
  for (const action of actions) {
    const current = freshCard();
    switch (action.type) {
      case "setDueDate":
        store.updateCard(current.id, {
          due: action.mode === "now" ? endOfDay() : addDaysISO(action.days ?? 1),
          dueComplete: false,
        });
        break;
      case "markDueComplete":
        store.updateCard(current.id, {
          dueComplete: true,
          due: current.due ?? endOfDay(),
        });
        break;
      case "addLabel":
        if (!current.idLabels.includes(action.idLabel)) {
          store.updateCard(current.id, { idLabels: [...current.idLabels, action.idLabel] });
        }
        break;
      case "removeLabel":
        store.updateCard(current.id, {
          idLabels: current.idLabels.filter((l) => l !== action.idLabel),
        });
        break;
      case "moveCard":
        if (current.idList !== action.idList) {
          store.moveCardToEnd(current.id, action.idList);
        }
        break;
      case "addChecklist":
        store.addChecklist(current.id, action.name);
        break;
      case "addComment":
        store.addComment(current.id, action.text);
        break;
    }
    applied.push(describeAction(action, board));
  }
  return applied;
}
