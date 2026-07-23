import React from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: React.ReactNode;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
}

export class ChartErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Chart render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center gap-2 p-4 rounded-lg border border-border bg-muted/30 text-sm text-muted-foreground">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{this.props.fallbackMessage ?? "This chart failed to render."}</span>
        </div>
      );
    }
    return this.props.children;
  }
}
