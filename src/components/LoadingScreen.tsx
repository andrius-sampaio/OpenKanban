export function LoadingScreen({ message = "Carregando quadro…" }: { message?: string }) {
  return (
    <div className="grid h-screen place-items-center" style={{ backgroundColor: "#0079BF" }}>
      <div className="flex flex-col items-center gap-3 text-white">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
        <p className="text-sm font-medium">{message}</p>
      </div>
    </div>
  );
}

export function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="grid h-screen place-items-center bg-trello-navy p-6">
      <div className="max-w-md rounded-xl bg-white p-5 text-center shadow-2xl">
        <h1 className="text-lg font-bold text-trello-navy">Não foi possível carregar o quadro</h1>
        <p className="mt-2 text-sm text-trello-muted">{message}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-md bg-trello-blue px-3 py-2 text-sm font-semibold text-white hover:bg-trello-blueHover"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}
