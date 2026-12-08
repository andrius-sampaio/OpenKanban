import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { isCloudEnabled, supabase } from "@/lib/supabase";
import { useBoardStore } from "@/store/board-store";
import { LoadingScreen, ErrorScreen } from "@/components/LoadingScreen";

const SessionContext = createContext<Session | null>(null);

export function useCloudSession() {
  return useContext(SessionContext);
}

/** Em modo local apenas renderiza os filhos. Em modo nuvem exige login. */
export function CloudAuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(isCloudEnabled ? undefined : null);
  const [error, setError] = useState<string | null>(null);
  const previousUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isCloudEnabled || !supabase) return;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setSession(data.session ?? null);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
        setSession(null);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Ao trocar de usuário/sair, limpa o estado do quadro em memória.
  useEffect(() => {
    if (!isCloudEnabled) return;
    const currentUser = session?.user.id ?? null;
    if (previousUserRef.current && previousUserRef.current !== currentUser) {
      localStorage.removeItem("openkanban:activeBoardId");
    }
    previousUserRef.current = currentUser;
    useBoardStore.setState({
      board: null,
      lists: [],
      cards: [],
      boards: [],
      activeBoardId: null,
      status: "loading",
      saveError: null,
    });
  }, [session?.user.id]);

  if (!isCloudEnabled) return <>{children}</>;
  if (error) return <ErrorScreen message={error} />;
  if (session === undefined) return <LoadingScreen message="Conectando à nuvem…" />;
  if (!session) return <CloudLogin />;
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

function CloudLogin() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !supabase) return;
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  };

  return (
    <div className="grid min-h-screen place-items-center bg-trello-blue p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 text-center">
          <img src="/kanban.svg" alt="" className="mx-auto h-12 w-12" />
          <h1 className="mt-3 text-xl font-bold text-trello-navy">OpenKanban na nuvem</h1>
          <p className="mt-1 text-sm text-trello-muted">
            Entre com seu e-mail para acessar seus quadros de qualquer dispositivo.
          </p>
        </div>

        {sent ? (
          <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
            Link enviado para <strong>{email}</strong>. Abra o e-mail e clique no link para entrar.
          </div>
        ) : (
          <>
            <label className="mb-1 block text-xs font-semibold text-trello-muted">E-mail</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submit()}
              placeholder="voce@exemplo.com"
              className="w-full rounded-md border border-black/15 px-3 py-2 text-sm text-trello-navy outline-none focus:border-trello-blue"
            />
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
            <button
              onClick={() => void submit()}
              disabled={loading || !email.trim()}
              className="mt-3 w-full rounded-md bg-trello-blue px-3 py-2 text-sm font-semibold text-white hover:bg-trello-blueHover disabled:opacity-50"
            >
              {loading ? "Enviando…" : "Enviar link de acesso"}
            </button>
            <p className="mt-3 text-center text-[11px] text-trello-faint">
              Sem senha: você recebe um link mágico por e-mail.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
