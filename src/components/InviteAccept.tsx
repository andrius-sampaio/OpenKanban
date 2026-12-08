import { useEffect, useState } from "react";
import { acceptBoardInvite } from "@/lib/api";
import { LoadingScreen, ErrorScreen } from "@/components/LoadingScreen";

export function InviteAccept({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    acceptBoardInvite(token)
      .then(() => {
        if (alive) window.location.replace("/");
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : "Convite inválido ou expirado.");
      });
    return () => {
      alive = false;
    };
  }, [token]);

  if (error) return <ErrorScreen message={`Não foi possível aceitar o convite: ${error}`} />;
  return <LoadingScreen message="Aceitando convite…" />;
}
