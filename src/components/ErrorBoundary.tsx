import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface State { hasError: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Rida Photo Studio recovered from an interface error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-fallback">
          <span className="brand-logo__name">Rida</span>
          <p className="eyebrow">A brief pause in the studio</p>
          <h1>Let’s frame that <em>again.</em></h1>
          <p>Something interrupted this page. Your saved shortlist and local catalogue are still on this device.</p>
          <div><button type="button" className="button button--dark" onClick={() => window.location.reload()}><RefreshCw size={16} /> Reload this page</button><a className="button button--outline" href="/">Return home</a></div>
        </main>
      );
    }
    return this.props.children;
  }
}
