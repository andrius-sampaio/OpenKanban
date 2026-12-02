import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Error boundary global: qualquer erro de runtime vira uma tela de erro com
 * mensagem (em vez de tela branca) + botão de recarregar.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[OpenKanban] erro não tratado:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          className="grid h-screen place-items-center"
          style={{ backgroundColor: "#0079BF" }}
        >
          <div className="mx-4 max-w-md rounded-xl bg-white p-6 text-center shadow-2xl">
            <p className="text-2xl">⚠️</p>
            <h1 className="mt-2 text-lg font-bold text-trello-navy">
              Algo deu errado
            </h1>
            <p className="mt-2 break-words rounded-md bg-red-50 p-3 text-left font-mono text-xs text-red-700">
              {this.state.error.message}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button onClick={() => window.location.reload()}>Recarregar</Button>
              <Button variant="outline" onClick={() => this.setState({ error: null })}>
                Tentar continuar
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
