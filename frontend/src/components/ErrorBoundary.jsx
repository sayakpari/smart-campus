import { Component } from 'react';
import { TriangleAlert } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) console.error('UI error:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center" role="alert">
        <TriangleAlert className="mb-3 h-10 w-10 text-amber-500" aria-hidden />
        <h1 className="text-lg font-semibold text-slate-800">Something went wrong on this page</h1>
        <p className="mt-1 text-sm text-slate-500">An unexpected error occurred. You can reload the page to try again.</p>
        <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
  }
}
