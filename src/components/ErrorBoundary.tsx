// Catches a crash while drawing a page, so the child sees a friendly message with a way out
// instead of a blank screen. Keyed by the path, so going to another page starts fresh.
import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode; fullPage?: boolean }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("page crashed", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className={this.props.fullPage ? "join-gate" : "page"}>
        <div className="error-box" role="alert">
          <span aria-hidden>😕</span>
          <p>Oops! Something went wrong on this page.</p>
          <div className="row-center">
            <button className="btn btn-primary" onClick={() => this.setState({ failed: false })}>
              Try again
            </button>
            <button className="btn btn-soft" onClick={() => location.assign("/app")}>
              Go home
            </button>
          </div>
        </div>
      </main>
    );
  }
}
