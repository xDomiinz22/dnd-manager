import { Component, type ReactNode } from "react";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Al cambiar (p. ej. la ruta), se vuelve a intentar mostrar el contenido. */
  resetKey: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page" role="alert">
        <EmptyState
          title="No se ha podido mostrar esta página."
          description="Comprueba tu conexión y recarga para volver a intentarlo."
          action={<Button onClick={() => window.location.reload()}>Recargar</Button>}
        />
      </div>
    );
  }
}
