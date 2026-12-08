import { useQuery } from "@tanstack/react-query";
import { useAutomationEngine } from "@/hooks/useAutomationEngine";
import { useReminders } from "@/hooks/useReminders";
import { useViewShortcuts } from "@/hooks/useViewShortcuts";
import { useBoardRealtime } from "@/hooks/useBoardRealtime";
import { useBoardStore, loadBoardIntoStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { BoardHeader } from "@/components/board/BoardHeader";
import { BoardView } from "@/components/board/BoardView";
import { BoardMenu } from "@/components/board/BoardMenu";
import { CardModal } from "@/components/card/CardModal";
import { CalendarView } from "@/components/views/CalendarView";
import { TimelineView } from "@/components/views/TimelineView";
import { ProductivityView } from "@/components/views/ProductivityView";
import { TodayView } from "@/components/views/TodayView";
import { FlowView } from "@/components/views/FlowView";
import { Toaster } from "@/components/ui/toast";
import { SelectionCopyToast } from "@/components/SelectionCopyToast";
import { LoadingScreen, ErrorScreen } from "@/components/LoadingScreen";
import { CloudAuthGate, useCloudSession } from "@/components/CloudAuthGate";
import { ShareView } from "@/components/ShareView";
import { InviteAccept } from "@/components/InviteAccept";

function OfflineBadge() {
  const status = useBoardStore((s) => s.status);
  if (status !== "offline") return null;
  return (
    <span className="rounded bg-amber-400/90 px-2 py-0.5 text-xs font-bold text-amber-950">
      Modo offline (demo) — servidor não conectado
    </span>
  );
}

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const shareToken = params.get("share");
  const inviteToken = params.get("invite");
  if (shareToken) return <ShareView token={shareToken} />;
  if (inviteToken) {
    return (
      <CloudAuthGate>
        <InviteAccept token={inviteToken} />
      </CloudAuthGate>
    );
  }
  return <MainApp />;
}

function MainApp() {
  useAutomationEngine();
  useReminders();
  useViewShortcuts();

  return (
    <CloudAuthGate>
      <AppContent />
    </CloudAuthGate>
  );
}

function AppContent() {
  const session = useCloudSession();
  useBoardRealtime();

  // React Query para a sincronização inicial; após hydrate, o Zustand é a
  // fonte de verdade da UI (atualizações otimistas), espelhando o padrão do Trello.
  const { error } = useQuery({
    queryKey: ["board", session?.user.id ?? "local"],
    queryFn: loadBoardIntoStore,
    staleTime: Infinity,
    retry: 0,
  });

  const board = useBoardStore((s) => s.board);
  const view = useUiStore((s) => s.view);

  if (!board) {
    if (error) return <ErrorScreen message={error instanceof Error ? error.message : String(error)} />;
    return <LoadingScreen />;
  }

  const bg = board.prefs.background ?? "#0079BF";
  const isGradient = bg.includes("gradient(");

  return (
    <div
      className="flex h-screen flex-col overflow-hidden"
      style={
        board.prefs.backgroundImage
          ? {
              backgroundImage: `url("${board.prefs.backgroundImage}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : isGradient
            ? { backgroundImage: bg, backgroundColor: "#1D2125" }
            : { backgroundColor: bg }
      }
    >
      <BoardHeader />
      <div className="flex items-center gap-2 px-3 pt-2">
        <OfflineBadge />
      </div>
      <main className="min-h-0 flex-1">
        {view === "board" && <BoardView />}
        {view === "today" && <TodayView />}
        {view === "flow" && <FlowView />}
        {view === "calendar" && <CalendarView />}
        {view === "timeline" && <TimelineView />}
        {view === "productivity" && <ProductivityView />}
      </main>
      <CardModal />
      <BoardMenu />
      <Toaster />
      <SelectionCopyToast />
    </div>
  );
}
