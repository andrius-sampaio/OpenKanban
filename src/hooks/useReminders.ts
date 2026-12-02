import { useEffect } from "react";
import { useBoardStore } from "@/store/board-store";

/**
 * Verifica lembretes pendentes a cada 30s e dispara notificações do navegador.
 * Um lembrete é disparado quando `reminderAt` chega (atrasos de até 1h são
 * notificados no retorno do app; atrasos maiores são descartados).
 */
export function useReminders() {
  useEffect(() => {
    const check = () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const now = Date.now();
      const store = useBoardStore.getState();
      for (const card of store.cards) {
        if (!card.reminderAt || card.reminderFired || card.closed) continue;
        const at = new Date(card.reminderAt).getTime();
        if (now >= at && now - at < 60 * 60 * 1000) {
          new Notification(`Lembrete: ${card.name}`, {
            body: "Chegou a hora marcada para este card.",
            tag: `openkanban-reminder-${card.id}`,
          });
          store.updateCard(card.id, { reminderFired: true });
        } else if (now - at >= 60 * 60 * 1000) {
          // Lembrete muito atrasado: descarta sem notificar.
          store.updateCard(card.id, { reminderFired: true });
        }
      }
    };

    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);
}
