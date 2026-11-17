import { Component } from 'react';

/**
 * Catches rendering errors anywhere below it so one broken component shows a
 * recovery screen instead of a blank white page (the "app crashes after a
 * push" scenario). The error is logged to the browser console for debugging;
 * see docs/DEBUGGING.md.
 *
 * Error boundaries must be class components: React has no hook equivalent of
 * componentDidCatch.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('StudySync crashed while rendering:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="crash" role="alert">
        <h1>Something went wrong</h1>
        <p>
          This page hit an unexpected error. Your data is safe on the server. Reload to try again,
          or go back to the dashboard.
        </p>
        <div className="crash-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <a className="btn btn-secondary" href="/dashboard">
            Go to dashboard
          </a>
        </div>
        {import.meta.env.DEV && (
          <pre className="crash-detail">{String(this.state.error?.stack || this.state.error)}</pre>
        )}
      </main>
    );
  }
}
