import { useEffect } from "react";
import { useBoardStore } from "@/store/board-store";
import { useCollabStore, type OnlineUser } from "@/store/collab-store";
import { useCloudSession } from "@/components/CloudAuthGate";
import { isCloudEnabled, supabase } from "@/lib/supabase";
import { fetchBoard } from "@/lib/api";
import { getLastLocalSaveAt } from "@/lib/cloud-api";
import { toast } from "@/store/ui-store";

/** Sincronização ao vivo do quadro + presença (modo nuvem). */
export function useBoardRealtime() {
  const boardId = useBoardStore((s) => s.board?.id);
  const hydrate = useBoardStore((s) => s.hydrate);
  const session = useCloudSession();
  const setOnlineUsers = useCollabStore((s) => s.setOnlineUsers);

  useEffect(() => {
    if (!isCloudEnabled || !supabase || !boardId || !session) return;
    const sb = supabase;

    const channel = sb.channel(`board:${boardId}`, {
      config: { presence: { key: session.user.id } },
    });

    channel.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "boards", filter: `id=eq.${boardId}` },
      async (payload) => {
        const newAt = (payload.new as { updated_at?: string } | null)?.updated_at;
        const localAt = getLastLocalSaveAt();
        // Ignora o eco da própria gravação.
        if (
          newAt &&
          localAt &&
          Math.abs(new Date(newAt).getTime() - new Date(localAt).getTime()) < 1500
        ) {
          return;
        }
        try {
          const data = await fetchBoard(boardId);
          hydrate(data, false);
          toast.info("Quadro atualizado por outra pessoa");
        } catch {
          // silencioso: o próximo evento/save sincroniza
        }
      },
    );

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, Array<{ user_id?: string; name?: string; email?: string }>>;
      const byId = new Map<string, OnlineUser>();
      for (const list of Object.values(state)) {
        for (const p of list) {
          if (!p.user_id) continue;
          byId.set(p.user_id, {
            userId: p.user_id,
            name: p.name || p.email || "Alguém",
            email: p.email || "",
          });
        }
      }
      setOnlineUsers([...byId.values()]);
    });

    void channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void channel.track({
          user_id: session.user.id,
          name: session.user.user_metadata?.full_name || session.user.email || "Alguém",
          email: session.user.email ?? "",
        });
      }
    });

    return () => {
      setOnlineUsers([]);
      void sb.removeChannel(channel);
    };
  }, [boardId, session, hydrate, setOnlineUsers]);
}
