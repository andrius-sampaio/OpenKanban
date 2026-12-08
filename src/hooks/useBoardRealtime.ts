import { useEffect } from "react";
import * as Y from "yjs";
import { useBoardStore } from "@/store/board-store";
import { useCollabStore, type OnlineUser } from "@/store/collab-store";
import { useCloudSession } from "@/components/CloudAuthGate";
import { isCloudEnabled, supabase } from "@/lib/supabase";
import { saveBoard } from "@/lib/api";
import { applyPayloadToDoc, createBoardDoc, decodeUpdate, docToPayload, encodeUpdate } from "@/lib/yjs-board";

/**
 * Sincronização CRDT (Yjs) via Supabase Broadcast + presença.
 * O documento é a fonte de verdade durante a sessão; o JSON do Supabase é o snapshot persistido.
 */
export function useBoardRealtime() {
  const boardId = useBoardStore((s) => s.board?.id);
  const hydrate = useBoardStore((s) => s.hydrate);
  const session = useCloudSession();
  const setOnlineUsers = useCollabStore((s) => s.setOnlineUsers);

  useEffect(() => {
    if (!isCloudEnabled || !supabase || !boardId || !session) return;
    const initial = useBoardStore.getState();
    if (!initial.board || initial.board.id !== boardId) return;

    const sb = supabase;
    const doc = createBoardDoc({ board: initial.board, lists: initial.lists, cards: initial.cards });

    const clientId = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const channel = sb.channel(`yjs:${boardId}`, {
      config: {
        broadcast: { self: false },
        presence: { key: session.user.id },
      },
    });

    let joined = false;
    let applyingDoc = false;
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    const knownUsers = new Set<string>();

    const sendUpdate = (update: Uint8Array) => {
      void channel.send({
        type: "broadcast",
        event: "yjs-update",
        payload: { update: encodeUpdate(update), clientId },
      });
    };

    const sendFullState = () => {
      if (!joined) return;
      sendUpdate(Y.encodeStateAsUpdate(doc));
    };

    const scheduleSave = () => {
      if (useBoardStore.getState().board?.role === "viewer") return;
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        const s = useBoardStore.getState();
        if (!s.board || s.board.id !== boardId) return;
        try {
          await saveBoard({ board: s.board, lists: s.lists, cards: s.cards, schemaVersion: 2 }, boardId);
        } catch {
          // próxima alteração tenta novamente
        }
      }, 700);
    };

    const applyDocToStore = () => {
      applyingDoc = true;
      try {
        const payload = docToPayload(doc);
        const currentRole = useBoardStore.getState().board?.role;
        if (currentRole) payload.board.role = currentRole;
        hydrate(payload, false);
      } finally {
        applyingDoc = false;
      }
    };

    const onDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === "remote") return;
      if (!joined) return;
      sendUpdate(update);
    };
    doc.on("update", onDocUpdate);

    const unsubscribeStore = useBoardStore.subscribe((next, prev) => {
      if (applyingDoc) return;
      if (!next.board || next.board.id !== boardId) return;
      if (next.board === prev.board && next.lists === prev.lists && next.cards === prev.cards) return;
      if (next.board.role === "viewer") return;
      applyPayloadToDoc(doc, { board: next.board, lists: next.lists, cards: next.cards });
    });

    channel.on("broadcast", { event: "yjs-update" }, (message) => {
      const payload = message.payload as { update?: string; clientId?: string } | undefined;
      if (!payload?.update || payload.clientId === clientId) return;
      try {
        Y.applyUpdate(doc, decodeUpdate(payload.update), "remote");
        applyDocToStore();
        scheduleSave();
      } catch {
        // mensagem inválida: ignora
      }
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, Array<{ user_id?: string; name?: string; email?: string }>>;
      const byId = new Map<string, OnlineUser>();
      let hasNew = false;
      for (const list of Object.values(state)) {
        for (const p of list) {
          if (!p.user_id) continue;
          if (!knownUsers.has(p.user_id)) {
            knownUsers.add(p.user_id);
            hasNew = true;
          }
          byId.set(p.user_id, {
            userId: p.user_id,
            name: p.name || p.email || "Alguém",
            email: p.email || "",
          });
        }
      }
      setOnlineUsers([...byId.values()]);
      // Quando alguém novo entra, envia o estado atual para sincronizar.
      if (hasNew) sendFullState();
    });

    // Anti-entropia: mesmo se um broadcast se perder, o estado converge.
    const syncTimer = setInterval(() => sendFullState(), 10000);

    void channel.subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      joined = true;
      // Sincroniza o estado atual com quem já está na sala.
      sendFullState();
      void channel.track({
        user_id: session.user.id,
        name: session.user.user_metadata?.full_name || session.user.email || "Alguém",
        email: session.user.email ?? "",
      });
    });

    return () => {
      joined = false;
      clearInterval(syncTimer);
      if (saveTimer) clearTimeout(saveTimer);
      unsubscribeStore();
      doc.off("update", onDocUpdate);
      doc.destroy();
      setOnlineUsers([]);
      void sb.removeChannel(channel);
    };
  }, [boardId, session, hydrate, setOnlineUsers]);
}
