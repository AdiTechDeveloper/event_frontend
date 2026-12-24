import { Component } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * If any page crashes while drawing, the user sees a calm message instead of a blank
 * screen or a technical error. Details stay in the browser console for the developer.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('Page error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div className="card max-w-md p-10 text-center">
          <p className="eyebrow mb-3">Just a moment</p>
          <h1 className="heading-display text-3xl">This page needs a refresh</h1>
          <p className="mt-3 text-ink-400">
            Something did not load as expected. Refreshing the page usually fixes it.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-ink-900 px-6 font-semibold text-white transition hover:bg-ink-800"
          >
            <RefreshCw className="h-5 w-5" />
            Refresh page
          </button>
        </div>
      </div>
    );
  }
}
