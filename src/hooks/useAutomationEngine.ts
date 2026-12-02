import { useEffect, useRef } from "react";
import { createAutomationEngine } from "@/automation/engine";

/**
 * Liga o motor de automação ao ciclo de vida do app.
 * Evidência REA: o Trello avalia regras Butler no servidor via eventos;
 * aqui o "event bus" é a assinatura do Zustand (transições idList/dueComplete).
 */
export function useAutomationEngine() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const unsubscribe = createAutomationEngine();
    return unsubscribe;
  }, []);
}
