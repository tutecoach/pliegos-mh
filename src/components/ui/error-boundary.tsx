import { Component, type ReactNode, type ErrorInfo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, RefreshCw } from "lucide-react";

export interface ComponentErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  variant?: "full" | "card" | "inline";
  onReset?: () => void;
}

interface ComponentErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Boundary de error modular y aislado para componentes individuales
 * (evita desmontar la aplicación completa cuando falla un componente pesado).
 */
export class ComponentErrorBoundary extends Component<
  ComponentErrorBoundaryProps,
  ComponentErrorBoundaryState
> {
  state: ComponentErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ComponentErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ComponentErrorBoundary]", error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const {
      fallbackTitle = "Error al renderizar el componente",
      fallbackMessage = "Ocurrió un error inesperado al cargar esta sección.",
      variant = "card",
    } = this.props;

    if (variant === "inline") {
      return (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{fallbackTitle}</span>
          </div>
          <Button variant="outline" size="sm" onClick={this.handleReset}>
            Reintentar
          </Button>
        </div>
      );
    }

    if (variant === "full") {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <Card className="max-w-md w-full">
            <CardHeader className="text-center">
              <AlertTriangle className="mx-auto text-destructive mb-2" size={48} />
              <CardTitle>{fallbackTitle}</CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-sm text-muted-foreground">{fallbackMessage}</p>
              {this.state.error && (
                <pre className="text-xs text-left bg-muted p-3 rounded-lg overflow-auto max-h-32">
                  {this.state.error.message}
                </pre>
              )}
              <div className="flex gap-2 justify-center">
                <Button variant="outline" onClick={this.handleReset}>
                  <RefreshCw size={14} className="mr-2" />Reintentar
                </Button>
                <Button onClick={() => window.location.href = "/dashboard"}>
                  Ir al Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardHeader className="text-center pb-2">
          <AlertTriangle className="mx-auto text-destructive mb-2" size={32} />
          <CardTitle className="text-base text-destructive">{fallbackTitle}</CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-3">
          <p className="text-xs text-muted-foreground">{fallbackMessage}</p>
          {this.state.error && (
            <pre className="text-xs text-left bg-muted/60 p-2.5 rounded border border-border overflow-auto max-h-24 font-mono">
              {this.state.error.message}
            </pre>
          )}
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={this.handleReset}>
              <RefreshCw size={12} className="mr-1.5" /> Reintentar sección
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }
}

export default ComponentErrorBoundary;
