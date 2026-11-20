import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  /** What to show instead of the crashed content. `reset` tries rendering the content again. */
  fallback: (props: { error: Error; reset: () => void }) => ReactNode;
  /** When any of these change (e.g. the page), a crashed boundary resets itself. */
  resetKeys?: readonly unknown[];
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches errors thrown while rendering its children, so one broken page shows a message
 * instead of blanking the whole app (Phase 3c-1). React only supports this as a class component.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the details for developers and browser tests; users see the fallback.
    console.error('Screen failed to render:', error, info.componentStack);
  }

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (!this.state.error) return;
    const before = previous.resetKeys ?? [];
    const after = this.props.resetKeys ?? [];
    if (
      before.length !== after.length ||
      before.some((key, index) => !Object.is(key, after[index]))
    ) {
      this.reset();
    }
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error)
      return this.props.fallback({ error: this.state.error, reset: this.reset });
    return this.props.children;
  }
}
