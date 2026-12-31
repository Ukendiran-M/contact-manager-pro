import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
    failed: boolean;
}

/** Shows a message instead of a blank page when something breaks while drawing the page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
    state: ErrorBoundaryState = { failed: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { failed: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Page crashed:', error, info.componentStack);
    }

    render() {
        if (!this.state.failed) return this.props.children;

        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
                <h1 className="text-2xl font-bold">Something went wrong</h1>
                <p className="text-muted-foreground mt-2 mb-6">Anything you already saved is still there.</p>
                <button
                    onClick={() => window.location.assign('/dashboard')}
                    className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium"
                >
                    Back to dashboard
                </button>
            </div>
        );
    }
}
