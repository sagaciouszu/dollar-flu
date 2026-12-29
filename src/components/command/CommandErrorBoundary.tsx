import { Component, type ErrorInfo, type ReactNode } from "react";
import { BracketButton } from "@/components/shd/kit";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Global interface fault state. A render error anywhere in the terminal
 * becomes an SHD readout with the message and one recovery action, never a
 * blank page. Data regions own their local empty/loading states; this is the
 * last line.
 */
export class CommandErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("City Emergency interface fault", error, info);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div
        role="alert"
        className="flex min-h-dvh flex-col items-start justify-center gap-3 p-6 font-data text-xs uppercase tracking-widest text-muted-foreground"
      >
        <span aria-hidden="true" className="text-destructive">
          ■
        </span>
        <h1 className="hud-title text-lg text-foreground">Signal lost {"//"} interface fault</h1>
        <p className="max-w-prose text-sm normal-case tracking-normal text-muted-foreground">
          The terminal stopped rendering. Reload restores the interface.
        </p>
        <p className="max-w-prose font-data text-xs normal-case tracking-normal text-muted-foreground/70">
          Fault code UI-01. Details are in the browser console.
        </p>
        <BracketButton variant="bracket" size="sm" onClick={() => window.location.reload()}>
          Reload terminal
        </BracketButton>
      </div>
    );
  }
}
